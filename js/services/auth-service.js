import { authConfig, hasFirebaseWebConfig } from "../config.js?v=3";
import { mockAuth } from "./mock-auth.js";

const LINE_SESSION_KEY = "zouzou-line-session-v1";
const FIREBASE_VERSION = "12.0.0";
let firebasePromise;
let liffPromise;

const firebaseConfigured = () => hasFirebaseWebConfig();
const mobileBrowser = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

async function getFirebase() {
  if (!firebaseConfigured()) throw new Error("尚未設定 Firebase Web App 設定。");
  if (!firebasePromise) {
    firebasePromise = Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-auth.js`),
    ]).then(([appSdk, authSdk]) => {
      const app = appSdk.getApps().length ? appSdk.getApp() : appSdk.initializeApp(authConfig.firebase);
      return { app, auth: authSdk.getAuth(app), authSdk };
    });
  }
  return firebasePromise;
}

function normalizeFirebaseUser(user, provider = "google") {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName || "Google 使用者",
    email: user.email || "",
    photoURL: user.photoURL || "",
    provider,
    authSource: "firebase",
  };
}

function readLineSession() {
  try { return JSON.parse(localStorage.getItem(LINE_SESSION_KEY) || "null"); }
  catch { return null; }
}

async function loadLiff() {
  if (!authConfig.liffId) throw new Error("尚未填入 LINE LIFF ID。");
  if (!liffPromise) {
    liffPromise = new Promise((resolve, reject) => {
      if (window.liff) return resolve(window.liff);
      const script = document.createElement("script");
      script.src = "https://static.line-scdn.net/liff/edge/2/sdk.js";
      script.async = true;
      script.onload = () => window.liff ? resolve(window.liff) : reject(new Error("LINE LIFF SDK 載入失敗。"));
      script.onerror = () => reject(new Error("無法載入 LINE LIFF SDK，請檢查網路連線。"));
      document.head.append(script);
    });
  }
  const liff = await liffPromise;
  await liff.init({ liffId: authConfig.liffId });
  return liff;
}

async function lineSignIn() {
  if (!authConfig.liffId) return mockAuth.signIn("line");
  const liff = await loadLiff();
  if (!liff.isLoggedIn()) {
    liff.login({ redirectUri: window.location.href });
    return null;
  }

  const profile = await liff.getProfile();
  const idToken = liff.getIDToken();
  if (!profile?.userId || !idToken) throw new Error("LINE 未提供登入識別資料，請確認 LIFF 已開啟 openid 與 profile 權限。");

  if (authConfig.lineFirebaseExchangeUrl) {
    if (!firebaseConfigured()) throw new Error("LINE 共用 Firestore 前，請先設定 Firebase Web App。");
    const response = await fetch(authConfig.lineFirebaseExchangeUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.customToken) throw new Error(result.message || "LINE Firebase 身分交換失敗。");
    const { auth, authSdk } = await getFirebase();
    const credential = await authSdk.signInWithCustomToken(auth, result.customToken);
    localStorage.removeItem(LINE_SESSION_KEY);
    return normalizeFirebaseUser(credential.user, "line");
  }

  // LIFF authenticates LINE only. This session is kept separate from Firebase Auth.
  if (firebaseConfigured()) {
    const { auth, authSdk } = await getFirebase();
    if (auth.currentUser) await authSdk.signOut(auth);
  }
  const user = {
    uid: `line-${profile.userId}`,
    displayName: profile.displayName || "LINE 使用者",
    email: "",
    photoURL: profile.pictureUrl || "",
    provider: "line",
    authSource: "liff",
  };
  localStorage.setItem(LINE_SESSION_KEY, JSON.stringify(user));
  return user;
}

export const authService = {
  getProviderStatus() {
    return {
      google: firebaseConfigured() ? "firebase" : "demo",
      line: authConfig.liffId ? "liff" : "demo",
      mobile: mobileBrowser(),
    };
  },

  async getCurrentUser() {
    if (!firebaseConfigured()) return readLineSession() || await mockAuth.getCurrentUser();
    const { auth, authSdk } = await getFirebase();
    let redirectResult = null;
    let redirectError = null;
    try { redirectResult = await authSdk.getRedirectResult(auth); }
    catch (error) { redirectError = error; }
    if (redirectResult?.user) return normalizeFirebaseUser(redirectResult.user, "google");
    await auth.authStateReady();
    if (auth.currentUser) return normalizeFirebaseUser(auth.currentUser, "google");
    if (redirectError) throw redirectError;
    return readLineSession();
  },

  async signIn(provider) {
    if (provider === "line") return lineSignIn();
    if (!firebaseConfigured()) return mockAuth.signIn("google");

    localStorage.removeItem(LINE_SESSION_KEY);
    const { auth, authSdk } = await getFirebase();
    const googleProvider = new authSdk.GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: "select_account" });
    try {
      const credential = await authSdk.signInWithPopup(auth, googleProvider);
      return normalizeFirebaseUser(credential.user, "google");
    } catch (error) {
      const shouldRedirect = error.code === "auth/popup-blocked"
        || (mobileBrowser() && [
          "auth/operation-not-supported-in-this-environment",
          "auth/web-storage-unsupported",
        ].includes(error.code));
      if (shouldRedirect) {
        await authSdk.signInWithRedirect(auth, googleProvider);
        return null;
      }
      throw error;
    }
  },

  async signOut(user) {
    if (user?.authSource === "firebase" && firebaseConfigured()) {
      const { auth, authSdk } = await getFirebase();
      await authSdk.signOut(auth);
    }
    if (user?.provider === "line") {
      localStorage.removeItem(LINE_SESSION_KEY);
      if (window.liff?.isLoggedIn?.()) window.liff.logout();
    }
    await mockAuth.signOut();
  },
};
