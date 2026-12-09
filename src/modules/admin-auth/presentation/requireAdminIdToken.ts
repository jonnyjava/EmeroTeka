'use client';

import { firebaseAuthService } from '../infrastructure/FirebaseAuthService';

/**
 * Returns a fresh Firebase ID token for a server action or upload, or throws
 * when there is no signed-in session. Admin sections call it before every
 * mutation so a missing token fails fast with a visible message instead of a
 * round trip with an empty token.
 */
export async function requireAdminIdToken(): Promise<string> {
  const idToken = await firebaseAuthService.getIdToken();
  if (!idToken) {
    throw new Error('Sesión no válida. Vuelve a iniciar sesión como administrador.');
  }
  return idToken;
}
