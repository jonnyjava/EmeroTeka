import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = typeof window !== 'undefined' ? getAuth(app) : ({} as any);
export const googleAuthProvider = typeof window !== 'undefined' ? new GoogleAuthProvider() : ({} as any);
