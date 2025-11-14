import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBdiV06-SfhSntykRFBcZ_XNhvQ158bueM",
  authDomain: "hotel-palacio-canton.firebaseapp.com",
  projectId: "hotel-palacio-canton",
  storageBucket: "hotel-palacio-canton.appspot.com",
  messagingSenderId: "420355225685",
  appId: "1:420355225685:web:cba67d325efa4f59c73cdc",
  measurementId: "G-QR3LD5QKWK"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
const auth = getAuth(app);
const db = getFirestore(app);

export { auth, db };