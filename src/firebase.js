// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyBPFWpLAftFbz5_9F9m4ElplyJYAhlhgr0",
    authDomain: "employee-performance-tra-b345b.firebaseapp.com",
    projectId: "employee-performance-tra-b345b",
    storageBucket: "employee-performance-tra-b345b.firebasestorage.app",
    messagingSenderId: "26289386154",
    appId: "1:26289386154:web:1ee3dba098f74c597596d3"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore and export it
export const db = getFirestore(app);