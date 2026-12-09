import { RawAuthUser } from '../application/VerifyAdminAuthorizationUseCase';

export interface IAdminAuthService {
  signInWithGoogle(): Promise<RawAuthUser>;
  signOut(): Promise<void>;
  onAuthStateChanged(callback: (user: RawAuthUser | null) => void): () => void;
  getCurrentUser(): RawAuthUser | null;
  /** Fresh Firebase ID token for server-side verification, or null when signed out. */
  getIdToken(): Promise<string | null>;
}
