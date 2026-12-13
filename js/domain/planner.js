const ENERGY_RANK = { low: 1, medium: 2, high: 3 };
export const TRANSITION_BUFFER_MINUTES = 15;

function matchesCriteria(place, criteria) {
  if (place.city !== criteria.city) return false;
  if (criteria.district && place.district !== criteria.district) return false;
  if (!criteria.includeVisited && place.visited) return false;
  if ((ENERGY_RANK[place.energyLevel] || 2) > (ENERGY_RANK[criteria.maxEnergyLevel] || 2)) return false;
  return true;
}

const duration = (place) => Math.max(15, Number(place.estimatedDurationMinutes) || 60);

function orderCandidates(candidates, selected, criteria, strategy = "variety") {
  const usedCategories = new Set(selected.map((item) => item.placeSnapshot.category));
  return [...candidates].sort((a, b) => {
    const aNewCategory = usedCategories.has(a.category) ? 1 : 0;
    const bNewCategory = usedCategories.has(b.category) ? 1 : 0;
    const aMoodMatches = (a.moodTagIds || []).filter((id) => criteria.selectedMoodTagIds?.includes(id)).length;
    const bMoodMatches = (b.moodTagIds || []).filter((id) => criteria.selectedMoodTagIds?.includes(id)).length;
    const aEnergy = ENERGY_RANK[a.energyLevel] || 2;
    const bEnergy = ENERGY_RANK[b.energyLevel] || 2;
    if (strategy === "light") {
      if (aEnergy !== bEnergy) return aEnergy - bEnergy;
      if (aMoodMatches !== bMoodMatches) return bMoodMatches - aMoodMatches;
      if (duration(a) !== duration(b)) return duration(a) - duration(b);
      if (aNewCategory !== bNewCategory) return aNewCategory - bNewCategory;
    } else if (strategy === "mood") {
      if (aMoodMatches !== bMoodMatches) return bMoodMatches - aMoodMatches;
      if (aEnergy !== bEnergy) return aEnergy - bEnergy;
      if (aNewCategory !== bNewCategory) return aNewCategory - bNewCategory;
      if (duration(a) !== duration(b)) return duration(a) - duration(b);
    } else {
      if (aMoodMatches !== bMoodMatches) return bMoodMatches - aMoodMatches;
      if (aNewCategory !== bNewCategory) return aNewCategory - bNewCategory;
      if (duration(a) !== duration(b)) return duration(a) - duration(b);
      if (aEnergy !== bEnergy) return aEnergy - bEnergy;
    }
    if (Boolean(a.visited) !== Boolean(b.visited)) return Number(a.visited) - Number(b.visited);
    return a.name.localeCompare(b.name, "zh-Hant");
  });
}

function snapshotItem(place, sequence) {
  return {
    placeId: place.id,
    sequence,
    plannedDurationMinutes: duration(place),
    placeSnapshot: {
      name: place.name,
      city: place.city,
      district: place.district || "",
      category: place.category,
      url: place.url || "",
      openingHoursText: place.openingHoursText || "",
      energyLevel: place.energyLevel || "medium",
    },
  };
}

export function calculateTotalMinutes(items) {
  const stays = items.reduce((sum, item) => sum + (Number(item.plannedDurationMinutes) || 60), 0);
  const buffers = Math.max(0, items.length - 1) * TRANSITION_BUFFER_MINUTES;
  return stays + buffers;
}

export function generateItinerary(places, criteria, strategy = "variety") {
  const candidates = places.filter((place) => matchesCriteria(place, criteria));
  const items = [];
  let remaining = Number(criteria.availableMinutes) || 0;

  while (candidates.length) {
    const ordered = orderCandidates(candidates, items, criteria, strategy);
    const next = ordered.find((place) => duration(place) + (items.length ? TRANSITION_BUFFER_MINUTES : 0) <= remaining);
    if (!next) break;
    candidates.splice(candidates.indexOf(next), 1);
    items.push(snapshotItem(next, items.length + 1));
    remaining -= duration(next) + (items.length > 1 ? TRANSITION_BUFFER_MINUTES : 0);
  }

  return {
    id: null,
    title: `${criteria.city}${criteria.district ? `・${criteria.district}` : ""}行程草稿`,
    city: criteria.city,
    district: criteria.district || "",
    availableMinutes: Number(criteria.availableMinutes),
    selectedMoodTagIds: [...(criteria.selectedMoodTagIds || [])],
    maxEnergyLevel: criteria.maxEnergyLevel,
    includeVisited: Boolean(criteria.includeVisited),
    estimatedTotalMinutes: calculateTotalMinutes(items),
    items,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function generateItineraryOptions(places, criteria) {
  const strategies = [
    { id: "light", title: "輕鬆走", description: "優先安排低體力、停留較短的地點。", sort: "light" },
    ...(criteria.selectedMoodTagIds?.length ? [{ id: "mood", title: "心情優先", description: "優先安排符合所選心情的地點。", sort: "mood" }] : []),
    { id: "variety", title: "類別多元", description: "優先安排不同地點類別。", sort: "variety" },
  ];
  const seen = new Set();
  return strategies.flatMap((strategy) => {
    const itinerary = generateItinerary(places, criteria, strategy.sort);
    const key = itinerary.items.map((item) => item.placeId).join("|");
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ ...itinerary, optionId: strategy.id, optionTitle: strategy.title, optionDescription: strategy.description }];
  });
}

/** Return unplanned places in the chosen county, respecting the visited toggle. */
export function getCountySuggestions(places, criteria, excludedPlaceIds = []) {
  const moodIds = criteria.selectedMoodTagIds || [];
  const energyLimit = ENERGY_RANK[criteria.maxEnergyLevel] || 2;
  const bufferMinutes = Number(criteria.bufferMinutes) || 0;
  const remainingMinutes = Number(criteria.remainingMinutes) || 0;
  const mismatchCount = (place) => Number(Boolean(criteria.district && place.district !== criteria.district))
    + Number((ENERGY_RANK[place.energyLevel] || 2) > energyLimit)
    + Number(Boolean(moodIds.length && !(place.moodTagIds || []).some((id) => moodIds.includes(id))))
    + Number(duration(place) + bufferMinutes > remainingMinutes);
  const extraTimeNeeded = (place) => Math.max(0, duration(place) + bufferMinutes - remainingMinutes);
  const sorted = (items) => [...items].sort((a, b) =>
    mismatchCount(a) - mismatchCount(b)
    || extraTimeNeeded(a) - extraTimeNeeded(b)
    || duration(a) - duration(b)
    || a.name.localeCompare(b.name, "zh-Hant")
  );
  const excluded = new Set(excludedPlaceIds);
  return sorted(places.filter((place) =>
    place.city === criteria.city &&
    (criteria.includeVisited || !place.visited) &&
    !excluded.has(place.id)
  ));
}

export function getReplacementCandidates(places, itinerary, itemIndex) {
  const currentIds = new Set(itinerary.items.filter((_, index) => index !== itemIndex).map((item) => item.placeId));
  const criteria = {
    city: itinerary.city,
    district: itinerary.district,
    selectedMoodTagIds: itinerary.selectedMoodTagIds || [],
    maxEnergyLevel: itinerary.maxEnergyLevel || "high",
    includeVisited: Boolean(itinerary.includeVisited),
  };
  const currentDuration = itinerary.items[itemIndex]?.plannedDurationMinutes || 60;
  const budgetWithoutCurrent = calculateTotalMinutes(itinerary.items) - currentDuration;
  return places
    .filter((place) => !currentIds.has(place.id) && place.id !== itinerary.items[itemIndex]?.placeId && matchesCriteria(place, criteria))
    .filter((place) => budgetWithoutCurrent + duration(place) <= itinerary.availableMinutes)
    .sort((a, b) => {
      const aMoodMatches = (a.moodTagIds || []).filter((id) => criteria.selectedMoodTagIds.includes(id)).length;
      const bMoodMatches = (b.moodTagIds || []).filter((id) => criteria.selectedMoodTagIds.includes(id)).length;
      if (aMoodMatches !== bMoodMatches) return bMoodMatches - aMoodMatches;
      if (Boolean(a.visited) !== Boolean(b.visited)) return Number(a.visited) - Number(b.visited);
      const aEnergy = ENERGY_RANK[a.energyLevel] || 2;
      const bEnergy = ENERGY_RANK[b.energyLevel] || 2;
      return aEnergy - bEnergy || duration(a) - duration(b) || a.name.localeCompare(b.name, "zh-Hant");
    })
    .map((place) => snapshotItem(place, itemIndex + 1));
}
