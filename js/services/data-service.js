import { firebaseData } from "./firebase-data-service.js?v=2";
import { mockData } from "./mock-data-service.js?v=2";

let activeData = mockData;

export const dataService = {
  async setUser(user) {
    activeData = mockData;
    if (user?.authSource === "firebase") {
      await mockData.setUserId(user.uid);
      const localData = await mockData.exportCurrentData();
      await firebaseData.setUserId(user.uid, localData);
      activeData = firebaseData;
      return;
    }
    await firebaseData.setUserId(null);
    await mockData.setUserId(user?.uid || null);
  },
  listPlaces(...args) { return activeData.listPlaces(...args); },
  listTags(...args) { return activeData.listTags(...args); },
  listCategories(...args) { return activeData.listCategories(...args); },
  listItineraries(...args) { return activeData.listItineraries(...args); },
  savePlace(...args) { return activeData.savePlace(...args); },
  deletePlace(...args) { return activeData.deletePlace(...args); },
  setPlaceVisited(...args) { return activeData.setPlaceVisited(...args); },
  addTag(...args) { return activeData.addTag(...args); },
  addCategory(...args) { return activeData.addCategory(...args); },
  deleteCategory(...args) { return activeData.deleteCategory(...args); },
  deleteTag(...args) { return activeData.deleteTag(...args); },
  saveItinerary(...args) { return activeData.saveItinerary(...args); },
  deleteItinerary(...args) { return activeData.deleteItinerary(...args); },
  resetDemoData(...args) { return activeData.resetDemoData(...args); },
};
