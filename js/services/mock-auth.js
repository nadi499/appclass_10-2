const SESSION_KEY = "zouzou-demo-session-v1";

/** Mock authentication adapter. Replace this module with Firebase Auth later. */
export const mockAuth = {
  async getCurrentUser() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch {
      return null;
    }
  },

  async signIn(provider = "google") {
    const isLine = provider === "line";
    const user = isLine ? {
      uid: "demo-line-may",
      displayName: "May",
      email: "",
      photoURL: "",
      provider: "line",
      authSource: "demo",
    } : {
      uid: "demo-google-lin",
      displayName: "Lin",
      email: "lin@example.test",
      photoURL: "",
      provider: "google",
      authSource: "demo",
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    return user;
  },

  async signOut() {
    localStorage.removeItem(SESSION_KEY);
  },
};
