import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyA0gCJE0uHY1fgPbwSID7A1NVEtcv_FycE',
  authDomain: 'prolink-tech.firebaseapp.com',
  projectId: 'prolink-tech',
  storageBucket: 'prolink-tech.firebasestorage.app',
  messagingSenderId: '919299065488',
  appId: '1:919299065488:web:818e9269de6ecca2837a15',
  measurementId: 'G-MLH44ER9KJ',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
