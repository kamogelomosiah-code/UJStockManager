import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';
import type { Profile } from '../lib/types.ts';
import type { Cloud } from './types.ts';

interface Config {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  appId?: string;
}

/** Sign-in and saved places through Firebase Authentication and Firestore (users/{uid}). */
export function createFirebaseCloud(config: Config): Cloud {
  const app = initializeApp(config);
  const auth = getAuth(app); // keeps the user signed in on this device (local storage / IndexedDB)
  const db = getFirestore(app);

  return {
    onUser(callback) {
      return onAuthStateChanged(auth, (u) => callback(u ? { uid: u.uid, email: u.email ?? '', emailVerified: u.emailVerified } : null));
    },
    async signUp(email, password) {
      const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
      // The account exists and the user is signed in; a failed email must not undo that.
      await sendEmailVerification(user).catch((e) => console.warn('Could not send the verification email', e));
    },
    async signIn(email, password) {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    },
    signOut: () => signOut(auth),
    resetPassword: (email) => sendPasswordResetEmail(auth, email.trim()),
    async loadProfile(uid) {
      const snap = await getDoc(doc(db, 'users', uid));
      return snap.exists() ? (snap.data() as Profile) : null;
    },
    async saveProfile(uid, fields) {
      await setDoc(doc(db, 'users', uid), fields, { merge: true });
    },
  };
}
