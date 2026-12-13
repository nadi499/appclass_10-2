/**
 * Public client configuration only.
 * Firebase Web App config and LIFF ID are not server secrets. Never place a
 * LINE channel secret or Firebase service-account key in this file.
 */
export const authConfig = {
  firebase: {
    apiKey: "AIzaSyB7rfxWoxkq39OpamHxLD60ImTFWiGkX4s",
    authDomain: "app-class-76f49.firebaseapp.com",
    projectId: "app-class-76f49",
    storageBucket: "app-class-76f49.firebasestorage.app",
    appId: "1:293700413730:web:8441db8fd5cd5def3a5d7b",
    messagingSenderId: "293700413730",
    measurementId: "G-HXHM77G97S",
  },
  liffId: "",
  // Optional endpoint contract: POST { idToken } -> { customToken }.
  // Configure only after deploying a server-side LINE token verifier.
  lineFirebaseExchangeUrl: "",
};

export const hasFirebaseWebConfig = () => {
  const config = authConfig.firebase;
  return Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
};
