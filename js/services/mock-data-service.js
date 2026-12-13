const DATA_KEY = "zouzou-demo-data-v1";
let activeUserId = "demo-guest";
const storageKey = () => `${DATA_KEY}:${encodeURIComponent(activeUserId)}`;
const DEFAULT_TAGS = [
  { id: "mood-slow", name: "慢步調", tagType: "mood", isDefault: true },
  { id: "mood-food", name: "我想吃好吃的", tagType: "mood", isDefault: true },
  { id: "mood-new", name: "看看新地方", tagType: "mood", isDefault: true },
];
const DEFAULT_CATEGORIES = ["景點", "咖啡廳", "散步", "美食", "公園", "書店", "茶館"];

const samplePlaces = [
  { id: "place-dadaocheng", name: "大稻埕碼頭", city: "台北市", district: "大同區", category: "景點", moodTagIds: ["mood-slow", "mood-new"], energyLevel: "low", visited: false, estimatedDurationMinutes: 40, openingHoursText: "每日 06:00–22:00", description: "沿著河岸散步，看夕陽慢慢落下。", url: "https://maps.google.com/?q=%E5%A4%A7%E7%A8%BB%E5%9F%95%E7%A2%BC%E9%A0%AD", createdAt: "2026-11-18T08:00:00.000Z", updatedAt: "2026-11-18T08:00:00.000Z" },
  { id: "place-white-coffee", name: "留白計畫咖啡", city: "台北市", district: "大同區", category: "咖啡廳", moodTagIds: ["mood-slow"], energyLevel: "low", visited: false, estimatedDurationMinutes: 60, openingHoursText: "週二至週日 11:00–19:00", description: "適合坐下來休息，留一點空白給自己。", url: "https://maps.google.com/?q=%E5%A4%A7%E5%90%8C%E5%8D%80%E5%92%96%E5%95%A1%E5%BB%B3", createdAt: "2026-11-19T08:00:00.000Z", updatedAt: "2026-11-19T08:00:00.000Z" },
  { id: "place-dihua", name: "迪化街巷弄散策", city: "台北市", district: "大同區", category: "散步", moodTagIds: ["mood-slow", "mood-new"], energyLevel: "low", visited: true, estimatedDurationMinutes: 45, openingHoursText: "街區全天開放，店家時間各異", description: "逛老屋、選物店和巷內小店。", url: "https://maps.google.com/?q=%E8%BF%AA%E5%8C%96%E8%A1%97", createdAt: "2026-11-20T08:00:00.000Z", updatedAt: "2026-11-20T08:00:00.000Z" },
  { id: "place-yongle", name: "永樂市場小吃", city: "台北市", district: "大同區", category: "美食", moodTagIds: ["mood-food"], energyLevel: "medium", visited: false, estimatedDurationMinutes: 60, openingHoursText: "營業時間依店家公告", description: "挑一樣喜歡的小吃，當作散步的中場休息。", url: "https://maps.google.com/?q=%E6%B0%B8%E6%A8%82%E5%B8%82%E5%A0%B4", createdAt: "2026-11-21T08:00:00.000Z", updatedAt: "2026-11-21T08:00:00.000Z" },
  { id: "place-yanping", name: "延平河濱公園", city: "台北市", district: "大同區", category: "公園", moodTagIds: ["mood-slow"], energyLevel: "low", visited: false, estimatedDurationMinutes: 50, openingHoursText: "戶外空間全天開放", description: "找一段安靜的河岸步道走走。", url: "", createdAt: "2026-11-22T08:00:00.000Z", updatedAt: "2026-11-22T08:00:00.000Z" },
  { id: "place-bookstore", name: "小日子選物書店", city: "台北市", district: "大安區", category: "書店", moodTagIds: ["mood-new"], energyLevel: "low", visited: false, estimatedDurationMinutes: 45, openingHoursText: "週一至週日 12:00–20:00", description: "在巷子裡看看新書與生活選物。", url: "https://maps.google.com/?q=%E5%A4%A7%E5%AE%89%E5%8D%80%E6%9B%B8%E5%BA%97", createdAt: "2026-11-23T08:00:00.000Z", updatedAt: "2026-11-23T08:00:00.000Z" },
  { id: "place-teahouse", name: "青苔茶屋", city: "台中市", district: "西區", category: "茶館", moodTagIds: ["mood-slow"], energyLevel: "low", visited: false, estimatedDurationMinutes: 60, openingHoursText: "週三至週一 13:00–21:00", description: "午後喝杯茶，替行程放慢速度。", url: "", createdAt: "2026-11-24T08:00:00.000Z", updatedAt: "2026-11-24T08:00:00.000Z" },
  { id: "place-market", name: "第二市場尋味", city: "台中市", district: "中區", category: "美食", moodTagIds: ["mood-food", "mood-new"], energyLevel: "medium", visited: false, estimatedDurationMinutes: 75, openingHoursText: "營業時間依店家公告", description: "在市場裡挑幾樣在地小吃。", url: "https://maps.google.com/?q=%E5%8F%B0%E4%B8%AD%E7%AC%AC%E4%BA%8C%E5%B8%82%E5%A0%B4", createdAt: "2026-11-25T08:00:00.000Z", updatedAt: "2026-11-25T08:00:00.000Z" },
];

const snapshotOf = (place, sequence) => ({
  placeId: place.id,
  sequence,
  plannedDurationMinutes: place.estimatedDurationMinutes || 60,
  placeSnapshot: {
    name: place.name,
    city: place.city,
    district: place.district || "",
    category: place.category,
    url: place.url || "",
    openingHoursText: place.openingHoursText || "",
    energyLevel: place.energyLevel || "medium",
  },
});

function makeSeed() {
  const now = "2026-12-01T08:00:00.000Z";
  const places = structuredClone(samplePlaces);
  const items = [
    snapshotOf(places[0], 1),
    snapshotOf(places[1], 2),
    snapshotOf(places[3], 3),
  ];
  return {
    tags: structuredClone(DEFAULT_TAGS),
    categories: [],
    places,
    itineraries: [{
      id: "itinerary-sample",
      title: "大同區慢步調半日散策",
      city: "台北市",
      district: "大同區",
      availableMinutes: 240,
      selectedMoodTagIds: ["mood-slow"],
      maxEnergyLevel: "medium",
      includeVisited: false,
      estimatedTotalMinutes: 190,
      items,
      createdAt: now,
      updatedAt: now,
    }],
  };
}

function readData() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()) || "null");
    if (saved && Array.isArray(saved.places) && Array.isArray(saved.tags) && Array.isArray(saved.itineraries)) {
      let migrated = false;
      if (!Array.isArray(saved.categories)) {
        saved.categories = [];
        migrated = true;
      }
      if (saved.categories.includes("其他")) {
        saved.categories = saved.categories.filter((category) => category !== "其他");
        migrated = true;
      }
      if (saved.places.some((place) => place.category === "其他")) {
        saved.places = saved.places.map((place) => place.category === "其他" ? { ...place, category: "景點" } : place);
        migrated = true;
      }
      if (migrated) writeData(saved);
      return saved;
    }
  } catch {
    // Invalid local demo data is replaced with a clean seed below.
  }
  const seeded = makeSeed();
  writeData(seeded);
  return seeded;
}

function writeData(data) {
  localStorage.setItem(storageKey(), JSON.stringify(data));
}

function newId(prefix) {
  const uuid = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${uuid}`;
}

/** Local mock data adapter. Its methods can be replaced by Firestore calls later. */
export const mockData = {
  async setUserId(uid) { activeUserId = uid || "demo-guest"; },
  async exportCurrentData() { return structuredClone(readData()); },
  async listPlaces() { return structuredClone(readData().places); },
  async listTags() { return structuredClone(readData().tags); },
  async listCategories() { return structuredClone(readData().categories); },
  async listItineraries() { return structuredClone(readData().itineraries); },

  async savePlace(input) {
    const data = readData();
    const now = new Date().toISOString();
    const existing = data.places.find((place) => place.id === input.id);
    const place = {
      ...existing,
      ...input,
      id: existing?.id || input.id || newId("place"),
      moodTagIds: Array.isArray(input.moodTagIds) ? input.moodTagIds : [],
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    if (existing) data.places = data.places.map((item) => item.id === place.id ? place : item);
    else data.places.unshift(place);
    writeData(data);
    return structuredClone(place);
  },

  async deletePlace(placeId) {
    const data = readData();
    data.places = data.places.filter((place) => place.id !== placeId);
    writeData(data);
  },

  async setPlaceVisited(placeId, visited) {
    const data = readData();
    data.places = data.places.map((place) => place.id === placeId
      ? { ...place, visited: Boolean(visited), updatedAt: new Date().toISOString() }
      : place);
    writeData(data);
  },

  async addTag(name, tagType = "custom") {
    const data = readData();
    const cleaned = String(name || "").trim();
    if (!cleaned) throw new Error(tagType === "mood" ? "請輸入心情名稱。" : "請輸入標籤名稱。");
    if (!["mood", "custom"].includes(tagType)) throw new Error("無法新增這種標籤類型。");
    if (data.tags.some((tag) => tag.name.toLocaleLowerCase() === cleaned.toLocaleLowerCase())) throw new Error("已有相同名稱的標籤。");
    const tag = { id: newId(tagType), name: cleaned, tagType, isDefault: false, createdAt: new Date().toISOString() };
    data.tags.push(tag);
    writeData(data);
    return structuredClone(tag);
  },

  async addCategory(name) {
    const data = readData();
    const cleaned = String(name || "").trim();
    if (!cleaned) throw new Error("請輸入地點類別名稱。");
    if (cleaned === "其他") throw new Error("「其他」類型已移除，請改用既有類型或新增其他名稱。");
    if ([...DEFAULT_CATEGORIES, ...data.categories].some((item) => item.toLocaleLowerCase() === cleaned.toLocaleLowerCase())) throw new Error("已有相同名稱的地點類別。");
    data.categories.push(cleaned);
    writeData(data);
    return cleaned;
  },

  async deleteCategory(name) {
    const data = readData();
    if (DEFAULT_CATEGORIES.includes(name)) throw new Error("預設地點類別不能刪除。");
    if (!data.categories.includes(name)) throw new Error("找不到這個地點類別。");
    data.categories = data.categories.filter((category) => category !== name);
    data.places = data.places.map((place) => place.category === name ? { ...place, category: "景點" } : place);
    writeData(data);
  },

  async deleteTag(tagId) {
    const data = readData();
    const target = data.tags.find((tag) => tag.id === tagId);
    if (!target || target.isDefault) throw new Error("預設標籤不能刪除。");
    data.tags = data.tags.filter((tag) => tag.id !== tagId);
    data.places = data.places.map((place) => ({
      ...place,
      moodTagIds: (place.moodTagIds || []).filter((id) => id !== tagId),
      customTagIds: (place.customTagIds || []).filter((id) => id !== tagId),
    }));
    writeData(data);
  },

  async saveItinerary(input) {
    const data = readData();
    const now = new Date().toISOString();
    const existing = data.itineraries.find((item) => item.id === input.id);
    const itinerary = {
      ...existing,
      ...input,
      id: existing?.id || input.id || newId("itinerary"),
      items: (input.items || []).map((item, index) => ({ ...item, sequence: index + 1 })),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    if (existing) data.itineraries = data.itineraries.map((item) => item.id === itinerary.id ? itinerary : item);
    else data.itineraries.unshift(itinerary);
    writeData(data);
    return structuredClone(itinerary);
  },

  async deleteItinerary(itineraryId) {
    const data = readData();
    data.itineraries = data.itineraries.filter((item) => item.id !== itineraryId);
    writeData(data);
  },

  async resetDemoData() {
    localStorage.removeItem(storageKey());
    return makeSeed();
  },
};
