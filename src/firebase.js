import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirebaseConfigResult } from "./config/env";

const { config, error: configError } = getFirebaseConfigResult();

let app = null;
let auth = null;
let firebaseInitError = configError;

if (config) {
  try {
    app = initializeApp(config);
    auth = getAuth(app);
  } catch (error) {
    firebaseInitError = new Error(
      `Unable to initialize Firebase client SDK: ${error?.message || "Unknown configuration error."}`
    );
  }
}

if (firebaseInitError && typeof console !== "undefined") {
  console.error(firebaseInitError.message);
}

export { app, auth, firebaseInitError };
