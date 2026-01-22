import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDe7ScrmZ4817nYsab-7zYxWA7TuFkEkYQ",
  authDomain: "bakery-pos-335cc.firebaseapp.com",
  projectId: "bakery-pos-335cc",
  storageBucket: "bakery-pos-335cc.firebasestorage.app",
  messagingSenderId: "492329133495",
  appId: "1:492329133495:web:15d7ec9ef66f8a398a7432"
};

const app = initializeApp(firebaseConfig);

// 🔴 THESE TWO EXPORTS MUST EXIST
export const auth = getAuth(app);
export const db = getFirestore(app);






// 123456@
// // Import the functions you need from the SDKs you need
// // import { initializeApp } from "firebase/app";
// import { getAuth } from "firebase/auth";
// import { getFirestore } from "firebase/firestore";

// import { initializeApp } from "firebase/app";
// import { getAnalytics } from "firebase/analytics";
// // TODO: Add SDKs for Firebase products that you want to use
// // https://firebase.google.com/docs/web/setup#available-libraries

// // Your web app's Firebase configuration
// // For Firebase JS SDK v7.20.0 and later, measurementId is optional
// const firebaseConfig = {
//   apiKey: "AIzaSyDe7ScrmZ4817nYsab-7zYxWA7TuFkEkYQ",
//   authDomain: "bakery-pos-335cc.firebaseapp.com",
//   projectId: "bakery-pos-335cc",
//   storageBucket: "bakery-pos-335cc.firebasestorage.app",
//   messagingSenderId: "492329133495",
//   appId: "1:492329133495:web:15d7ec9ef66f8a398a7432",
//   measurementId: "G-QD0R19MZ7C"
// };

// // Initialize Firebase
// const app = initializeApp(firebaseConfig);
// const analytics = getAnalytics(app);






