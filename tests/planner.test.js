import test from "node:test";
import assert from "node:assert/strict";
import { calculateTotalMinutes, generateItinerary, generateItineraryOptions, getCountySuggestions, getReplacementCandidates, TRANSITION_BUFFER_MINUTES } from "../js/domain/planner.js";

const place = (id, options = {}) => ({
  id,
  name: id,
  city: "台北市",
  district: "大同區",
  category: "景點",
  moodTagIds: [],
  energyLevel: "low",
  visited: false,
  estimatedDurationMinutes: 60,
  ...options,
});

const criteria = (overrides = {}) => ({
  city: "台北市",
  district: "大同區",
  availableMinutes: 240,
  selectedMoodTagIds: [],
  maxEnergyLevel: "medium",
  includeVisited: false,
  ...overrides,
});

test("計算站間緩衝：n 個站只加 n-1 個 15 分鐘緩衝", () => {
  const items = [
    { plannedDurationMinutes: 40 },
    { plannedDurationMinutes: 60 },
    { plannedDurationMinutes: 45 },
  ];
  assert.equal(calculateTotalMinutes(items), 40 + 60 + 45 + TRANSITION_BUFFER_MINUTES * 2);
});

test("生成行程只取符合條件且未造訪的地點，總時間不超出預算", () => {
  const places = [
    place("a", { estimatedDurationMinutes: 60 }),
    place("b", { estimatedDurationMinutes: 60, category: "咖啡廳" }),
    place("visited", { visited: true, category: "美食" }),
    place("other-city", { city: "台中市" }),
  ];
  const draft = generateItinerary(places, criteria({ availableMinutes: 130 }));
  assert.equal(draft.items.length, 1);
  assert.equal(draft.estimatedTotalMinutes, 60);
  assert.ok(draft.estimatedTotalMinutes <= draft.availableMinutes);
  assert.ok(!draft.items.some((item) => item.placeId === "visited" || item.placeId === "other-city"));
});

test("心情作為排序偏好，體力仍採最高耗能限制", () => {
  const places = [
    place("food-low", { moodTagIds: ["food"], energyLevel: "low" }),
    place("slow-medium", { moodTagIds: ["slow"], energyLevel: "medium", category: "咖啡廳" }),
    place("new-high", { moodTagIds: ["new"], energyLevel: "high", category: "散步" }),
    place("no-mood", { moodTagIds: [], energyLevel: "low", category: "公園" }),
  ];
  const draft = generateItinerary(places, criteria({
    selectedMoodTagIds: ["slow", "food"],
    maxEnergyLevel: "medium",
  }));
  const ids = draft.items.map((item) => item.placeId);
  assert.ok(ids.includes("food-low"));
  assert.ok(ids.includes("slow-medium"));
  assert.ok(!ids.includes("new-high"));
  assert.ok(ids.includes("no-mood"));
  assert.ok(ids.indexOf("food-low") < ids.indexOf("no-mood"));
  assert.ok(ids.indexOf("slow-medium") < ids.indexOf("no-mood"));
});

test("使用者啟用包含已造訪後才會納入已造訪地點", () => {
  const places = [place("visited", { visited: true })];
  assert.equal(generateItinerary(places, criteria()).items.length, 0);
  assert.equal(generateItinerary(places, criteria({ includeVisited: true })).items.length, 1);
});

test("同縣市推薦涵蓋不同區域且放寬時間心情體力條件", () => {
  const places = [
    place("planned"),
    place("same-area", { estimatedDurationMinutes: 180, energyLevel: "high", moodTagIds: ["food"] }),
    place("other-district", { district: "中山區", category: "咖啡廳", moodTagIds: ["slow"] }),
    place("other-county", { city: "台中市", district: "西區" }),
    place("visited", { visited: true }),
  ];
  const suggestions = getCountySuggestions(places, { city: "台北市", includeVisited: false }, ["planned"]);
  assert.deepEqual(suggestions.map((item) => item.id), ["other-district", "same-area"]);
  assert.ok(!suggestions.some((item) => ["planned", "other-county", "visited"].includes(item.id)));
  assert.ok(getCountySuggestions(places, { city: "台北市", includeVisited: true }, ["planned"]).some((item) => item.id === "visited"));
});

test("依同一組條件產生多個不重複的行程方案", () => {
  const places = [
    place("low-energy", { estimatedDurationMinutes: 60, energyLevel: "low", category: "景點", moodTagIds: ["slow"] }),
    place("short-medium", { estimatedDurationMinutes: 30, energyLevel: "medium", category: "美食", moodTagIds: ["slow"] }),
    place("high-energy", { estimatedDurationMinutes: 60, energyLevel: "high", category: "咖啡廳", moodTagIds: ["slow"] }),
    place("long-medium", { estimatedDurationMinutes: 90, energyLevel: "medium", category: "公園", moodTagIds: ["slow"] }),
  ];
  const options = generateItineraryOptions(places, criteria({ availableMinutes: 160, maxEnergyLevel: "high", selectedMoodTagIds: ["slow"] }));
  assert.ok(options.length > 1 && options.length <= 3);
  const signatures = options.map((option) => option.items.map((item) => item.placeId).join("|"));
  assert.equal(new Set(signatures).size, signatures.length);
  assert.ok(options.every((option) => calculateTotalMinutes(option.items) <= option.availableMinutes));
});

test("替換候選不重複站點、排序偏好心情並遵守時間預算", () => {
  const places = [
    place("one", { estimatedDurationMinutes: 45, moodTagIds: ["slow"] }),
    place("two", { estimatedDurationMinutes: 45, moodTagIds: ["slow"], category: "咖啡廳" }),
    place("candidate", { moodTagIds: ["slow"], estimatedDurationMinutes: 60, category: "美食" }),
    place("too-long", { moodTagIds: ["slow"], estimatedDurationMinutes: 180, category: "公園" }),
    place("wrong-mood", { moodTagIds: ["food"], estimatedDurationMinutes: 30, category: "書店" }),
  ];
  const trip = generateItinerary(places.slice(0, 2), criteria({ selectedMoodTagIds: ["slow"], availableMinutes: 150 }));
  trip.items[0].placeId = "one";
  trip.items[1].placeId = "two";
  trip.items[0].placeSnapshot.category = "景點";
  trip.items[1].placeSnapshot.category = "咖啡廳";
  const candidates = getReplacementCandidates(places, trip, 0);
  assert.ok(candidates.some((item) => item.placeId === "candidate"));
  assert.ok(!candidates.some((item) => item.placeId === "two"));
  assert.ok(!candidates.some((item) => item.placeId === "too-long"));
  assert.ok(candidates.some((item) => item.placeId === "wrong-mood"));
  assert.ok(candidates.findIndex((item) => item.placeId === "candidate") < candidates.findIndex((item) => item.placeId === "wrong-mood"));
});
