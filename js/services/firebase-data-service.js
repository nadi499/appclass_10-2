import { authConfig, hasFirebaseWebConfig } from "../config.js?v=2";
import { mockData } from "./mock-data-service.js?v=2";

const FIREBASE_VERSION = "12.0.0";
const DEFAULT_CATEGORIES = ["景點", "咖啡廳", "散步", "美食", "公園", "書店", "茶館"];
let activeUserId = null;
let firebasePromise;

async function getFirestore() {
  if (!hasFirebaseWebConfig()) throw new Error("尚未設定 Firebase Web App 設定。");
  if (!firebasePromise) {
    firebasePromise = Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-firestore.js`),
    ]).then(([appSdk, firestoreSdk]) => {
      const app = appSdk.getApps().length ? appSdk.getApp() : appSdk.initializeApp(authConfig.firebase);
      return { db: firestoreSdk.getFirestore(app), firestoreSdk };
    });
  }
  return firebasePromise;
}

function requireUserId() {
  if (!activeUserId) throw new Error("請先使用 Google 帳號登入，再存取雲端資料。");
  return activeUserId;
}

async function readCollection(name) {
  const { db, firestoreSdk } = await getFirestore();
  const snapshot = await firestoreSdk.getDocs(firestoreSdk.collection(db, "users", requireUserId(), name));
  return snapshot.docs.map((item) => ({ ...item.data(), id: item.id }));
}

async function commitOperations(operations) {
  if (!operations.length) return;
  const { db, firestoreSdk } = await getFirestore();
  for (let start = 0; start < operations.length; start += 400) {
    const batch = firestoreSdk.writeBatch(db);
    operations.slice(start, start + 400).forEach((operation) => {
      if (operation.type === "delete") batch.delete(operation.ref);
      else if (operation.type === "update") batch.update(operation.ref, operation.data);
      else batch.set(operation.ref, operation.data);
    });
    await batch.commit();
  }
}

async function migrateLocalData(uid, legacyData) {
  const { db, firestoreSdk } = await getFirestore();
  const migrationRef = firestoreSdk.doc(db, "users", uid, "meta", "local-migration-v1");
  const migration = await firestoreSdk.getDoc(migrationRef);
  if (migration.exists()) return;

  const names = ["places", "tags", "categories", "itineraries"];
  const snapshots = await Promise.all(names.map((name) =>
    firestoreSdk.getDocs(firestoreSdk.collection(db, "users", uid, name))
  ));
  if (snapshots.some((snapshot) => !snapshot.empty)) {
    await firestoreSdk.setDoc(migrationRef, { completedAt: new Date().toISOString(), source: "existing-cloud-data" });
    return;
  }

  const operations = [];
  for (const name of names) {
    for (const item of legacyData?.[name] || []) {
      const id = name === "categories" ? undefined : item.id;
      const ref = id
        ? firestoreSdk.doc(db, "users", uid, name, id)
        : firestoreSdk.doc(firestoreSdk.collection(db, "users", uid, name));
      const data = name === "categories" ? { name: item } : { ...item, id: ref.id };
      operations.push({ type: "set", ref, data });
    }
  }
  await commitOperations(operations);
  await firestoreSdk.setDoc(migrationRef, { completedAt: new Date().toISOString(), source: "browser-local-data" });
}

function uniqueError(name, type) {
  if (!name) return new Error(type === "mood" ? "請輸入心情名稱。" : "請輸入標籤名稱。");
  return new Error(type === "mood" ? "已有相同名稱的心情。" : "已有相同名稱的標籤。");
}

export const firebaseData = {
  async setUserId(uid, legacyData) {
    activeUserId = uid || null;
    if (activeUserId) await migrateLocalData(activeUserId, legacyData);
  },

  async listPlaces() { return readCollection("places"); },
  async listTags() { return readCollection("tags"); },
  async listCategories() {
    const documents = await readCollection("categories");
    return documents.map((item) => item.name).filter(Boolean);
  },
  async listItineraries() { return readCollection("itineraries"); },

  async savePlace(input) {
    const { db, firestoreSdk } = await getFirestore();
    const uid = requireUserId();
    const ref = input.id
      ? firestoreSdk.doc(db, "users", uid, "places", input.id)
      : firestoreSdk.doc(firestoreSdk.collection(db, "users", uid, "places"));
    const existing = input.id ? await firestoreSdk.getDoc(ref) : null;
    const now = new Date().toISOString();
    const place = {
      ...input,
      id: ref.id,
      moodTagIds: Array.isArray(input.moodTagIds) ? input.moodTagIds : [],
      customTagIds: Array.isArray(input.customTagIds) ? input.customTagIds : [],
      createdAt: existing?.exists() ? existing.data().createdAt : (input.createdAt || now),
      updatedAt: now,
    };
    await firestoreSdk.setDoc(ref, place);
    return place;
  },

  async deletePlace(placeId) {
    const { db, firestoreSdk } = await getFirestore();
    await firestoreSdk.deleteDoc(firestoreSdk.doc(db, "users", requireUserId(), "places", placeId));
  },

  async setPlaceVisited(placeId, visited) {
    const { db, firestoreSdk } = await getFirestore();
    await firestoreSdk.updateDoc(firestoreSdk.doc(db, "users", requireUserId(), "places", placeId), {
      visited: Boolean(visited),
      updatedAt: new Date().toISOString(),
    });
  },

  async addTag(name, tagType = "custom") {
    const cleaned = String(name || "").trim();
    if (!cleaned) throw uniqueError(cleaned, tagType);
    if (!["mood", "custom"].includes(tagType)) throw new Error("無法新增這種標籤類型。");
    const tags = await this.listTags();
    if (tags.some((tag) => tag.name.toLocaleLowerCase() === cleaned.toLocaleLowerCase())) throw uniqueError(cleaned, tagType);
    const { db, firestoreSdk } = await getFirestore();
    const ref = firestoreSdk.doc(firestoreSdk.collection(db, "users", requireUserId(), "tags"));
    const tag = { id: ref.id, name: cleaned, tagType, isDefault: false, createdAt: new Date().toISOString() };
    await firestoreSdk.setDoc(ref, tag);
    return tag;
  },

  async addCategory(name) {
    const cleaned = String(name || "").trim();
    if (!cleaned) throw new Error("請輸入地點類別名稱。");
    if (cleaned === "其他") throw new Error("「其他」類型已移除，請改用既有類型或新增其他名稱。");
    const categories = await this.listCategories();
    if ([...DEFAULT_CATEGORIES, ...categories].some((item) => item.toLocaleLowerCase() === cleaned.toLocaleLowerCase())) throw new Error("已有相同名稱的地點類別。");
    const { db, firestoreSdk } = await getFirestore();
    const ref = firestoreSdk.doc(firestoreSdk.collection(db, "users", requireUserId(), "categories"));
    await firestoreSdk.setDoc(ref, { name: cleaned, createdAt: new Date().toISOString() });
    return cleaned;
  },

  async deleteCategory(name) {
    if (DEFAULT_CATEGORIES.includes(name)) throw new Error("預設地點類別不能刪除。");
    const { db, firestoreSdk } = await getFirestore();
    const uid = requireUserId();
    const [categories, places] = await Promise.all([this.listCategories(), this.listPlaces()]);
    if (!categories.includes(name)) throw new Error("找不到這個地點類別。");
    const categoryDocs = await firestoreSdk.getDocs(firestoreSdk.collection(db, "users", uid, "categories"));
    const category = categoryDocs.docs.find((item) => item.data().name === name);
    if (!category) throw new Error("找不到這個地點類別。");
    const operations = places.filter((place) => place.category === name).map((place) => ({
      type: "update",
      ref: firestoreSdk.doc(db, "users", uid, "places", place.id),
      data: { category: "景點", updatedAt: new Date().toISOString() },
    }));
    operations.push({ type: "delete", ref: category.ref });
    await commitOperations(operations);
  },

  async deleteTag(tagId) {
    const { db, firestoreSdk } = await getFirestore();
    const uid = requireUserId();
    const tag = (await this.listTags()).find((item) => item.id === tagId);
    if (!tag || tag.isDefault) throw new Error("預設標籤不能刪除。");
    const places = await this.listPlaces();
    const operations = places.map((place) => {
      const moodTagIds = (place.moodTagIds || []).filter((id) => id !== tagId);
      const customTagIds = (place.customTagIds || []).filter((id) => id !== tagId);
      if (moodTagIds.length === (place.moodTagIds || []).length && customTagIds.length === (place.customTagIds || []).length) return null;
      return {
        type: "update",
        ref: firestoreSdk.doc(db, "users", uid, "places", place.id),
        data: { moodTagIds, customTagIds, updatedAt: new Date().toISOString() },
      };
    }).filter(Boolean);
    operations.push({ type: "delete", ref: firestoreSdk.doc(db, "users", uid, "tags", tagId) });
    await commitOperations(operations);
  },

  async saveItinerary(input) {
    const { db, firestoreSdk } = await getFirestore();
    const uid = requireUserId();
    const ref = input.id
      ? firestoreSdk.doc(db, "users", uid, "itineraries", input.id)
      : firestoreSdk.doc(firestoreSdk.collection(db, "users", uid, "itineraries"));
    const existing = input.id ? await firestoreSdk.getDoc(ref) : null;
    const now = new Date().toISOString();
    const itinerary = {
      ...input,
      id: ref.id,
      items: (input.items || []).map((item, index) => ({ ...item, sequence: index + 1 })),
      createdAt: existing?.exists() ? existing.data().createdAt : (input.createdAt || now),
      updatedAt: now,
    };
    await firestoreSdk.setDoc(ref, itinerary);
    return itinerary;
  },

  async deleteItinerary(itineraryId) {
    const { db, firestoreSdk } = await getFirestore();
    await firestoreSdk.deleteDoc(firestoreSdk.doc(db, "users", requireUserId(), "itineraries", itineraryId));
  },

  async resetDemoData() {
    const { db, firestoreSdk } = await getFirestore();
    const uid = requireUserId();
    const names = ["places", "tags", "categories", "itineraries", "meta"];
    const operations = [];
    for (const name of names) {
      const snapshot = await firestoreSdk.getDocs(firestoreSdk.collection(db, "users", uid, name));
      snapshot.docs.forEach((item) => operations.push({ type: "delete", ref: item.ref }));
    }
    await commitOperations(operations);
    await mockData.resetDemoData();
    await mockData.setUserId(uid);
    const defaults = await mockData.exportCurrentData();
    await migrateLocalData(uid, defaults);
    return defaults;
  },
};
