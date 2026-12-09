import { adminAuth } from '@/src/lib/firebase-admin';
import { UnauthenticatedAdminError } from '../domain/AdminUser';
import { RawAuthUser } from '../application/VerifyAdminAuthorizationUseCase';
import { IAdminTokenVerifier } from './IAdminTokenVerifier';
export type { IAdminTokenVerifier };

/**
 * Server-only ID token verifier backed by the Firebase Admin SDK.
 * Import this from `'use server'` modules and route handlers only.
 */
export class FirebaseTokenVerifier implements IAdminTokenVerifier {
  async verifyIdToken(idToken: string | null | undefined): Promise<RawAuthUser> {
    if (!idToken) {
      throw new UnauthenticatedAdminError();
    }

    try {
      const decoded = await adminAuth.verifyIdToken(idToken);
      return {
        uid: decoded.uid,
        email: decoded.email ?? null,
        displayName: typeof decoded.name === 'string' ? decoded.name : null,
        photoURL: typeof decoded.picture === 'string' ? decoded.picture : null,
      };
    } catch {
      throw new UnauthenticatedAdminError();
    }
  }
}

export const firebaseTokenVerifier = new FirebaseTokenVerifier();
