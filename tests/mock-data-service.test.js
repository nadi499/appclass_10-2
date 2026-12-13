import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { mockData } from "../js/services/mock-data-service.js";

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
  clear() { this.values.clear(); }
}

globalThis.localStorage = new MemoryStorage();

beforeEach(() => localStorage.clear());

test("地點新增、修改及刪除後可由模擬資料服務讀取", async () => {
  const original = (await mockData.listPlaces())[0];
  const created = await mockData.savePlace({ name: "測試地點", city: "新北市", category: "景點", energyLevel: "low" });
  assert.ok((await mockData.listPlaces()).some((item) => item.id === created.id));
  const updated = await mockData.savePlace({ ...created, name: "更新後地點" });
  assert.equal(updated.name, "更新後地點");
  assert.equal((await mockData.listPlaces()).find((item) => item.id === created.id).name, "更新後地點");
  await mockData.deletePlace(created.id);
  assert.ok(!(await mockData.listPlaces()).some((item) => item.id === created.id));
  assert.ok((await mockData.listPlaces()).some((item) => item.id === original.id));
});

test("只支援心情標籤，不提供一般自訂標籤", async () => {
  await assert.rejects(mockData.addTag("一般標籤", "custom"), /只支援心情標籤/);
  const tag = await mockData.addTag("想散步");
  const place = await mockData.savePlace({ name: "心情地點", city: "台北市", category: "公園", energyLevel: "low", moodTagIds: [tag.id] });
  await mockData.deleteTag(tag.id);
  const updated = (await mockData.listPlaces()).find((item) => item.id === place.id);
  assert.deepEqual(updated.moodTagIds, []);
  assert.ok(!(await mockData.listTags()).some((item) => item.id === tag.id));
});

test("可新增自訂心情與地點類別，刪除類別會將既有地點改回景點", async () => {
  const mood = await mockData.addTag("想看海", "mood");
  assert.equal(mood.tagType, "mood");
  assert.ok((await mockData.listTags()).some((tag) => tag.id === mood.id));

  const category = await mockData.addCategory("展覽");
  assert.equal(category, "展覽");
  const place = await mockData.savePlace({ name: "測試展覽", city: "台北市", category, energyLevel: "low" });
  await mockData.deleteCategory(category);
  assert.equal((await mockData.listPlaces()).find((item) => item.id === place.id).category, "景點");
  assert.ok(!(await mockData.listCategories()).includes(category));
});

test("舊的其他類型資料會轉為景點，且不能再新增其他類型", async () => {
  const place = await mockData.savePlace({ name: "舊資料地點", city: "台北市", category: "其他", energyLevel: "low" });
  assert.equal((await mockData.listPlaces()).find((item) => item.id === place.id).category, "景點");
  await assert.rejects(mockData.addCategory("其他"), /已移除/);
});

test("已存行程保留地點快照，不受原地點刪除影響", async () => {
  const place = (await mockData.listPlaces())[0];
  const itinerary = await mockData.saveItinerary({
    title: "快照測試",
    city: place.city,
    availableMinutes: 120,
    items: [{ placeId: place.id, plannedDurationMinutes: 40, placeSnapshot: { name: place.name, city: place.city, category: place.category } }],
  });
  await mockData.deletePlace(place.id);
  const reopened = (await mockData.listItineraries()).find((item) => item.id === itinerary.id);
  assert.equal(reopened.items[0].placeSnapshot.name, place.name);
});
