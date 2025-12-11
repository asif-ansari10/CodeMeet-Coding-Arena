import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";

// ✅ Real Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyDZHRegiM33oLSikuQy-Nh45lb-Mb3Oxqg",
  authDomain: "project-manager-aac52.firebaseapp.com",
  projectId: "project-manager-aac52",
  storageBucket: "project-manager-aac52.appspot.com",
  messagingSenderId: "784436135955",
  appId: "1:784436135955:web:0ac6832462f021dc3d17e6",
  measurementId: "G-LJTNN8YHB6"
};

// ✅ Initialize Firebase
const app = initializeApp(firebaseConfig);

// ✅ Exports
export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);

export default app;
