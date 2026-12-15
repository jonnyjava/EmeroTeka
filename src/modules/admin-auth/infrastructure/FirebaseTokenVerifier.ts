import { adminAuth } from '@/src/lib/firebase-admin';
import { UnauthenticatedAdminError } from '../domain/AdminUser';
import { RawAuthUser } from '../application/VerifyAdminAuthorizationUseCase';
import { IAdminTokenVerifier } from './IAdminTokenVerifier';
export type { IAdminTokenVerifier };

type DecodedIdToken = Awaited<ReturnType<typeof adminAuth.verifyIdToken>>;

/**
 * The only code meaning the revocation lookup cannot run at all: the Admin
 * app (`src/lib/firebase-admin.ts`) is initialized with only a projectId, no
 * service-account credential / ADC, so fetching an OAuth2 token fails with
 * `app/invalid-credential`.
 *
 * Codes that mean the token itself is rejected — `auth/id-token-revoked`,
 * `auth/user-disabled`, `auth/argument-error`, `auth/internal-error`
 * (undecodable JWT), `auth/invalid-credential` (no projectId), … — never
 * retry. Retrying them would be useless and would mask real rejection.
 *
 * Signature verification works with a projectId alone, so we fall back to it
 * on `app/invalid-credential`. Where a credential IS configured (e.g. ADC on
 * GCP) the `getUser` lookup runs and revocation is enforced.
 */
const REVOCATION_LOOKUP_UNAVAILABLE_CODES = new Set(['app/invalid-credential']);

function getErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function toRawAuthUser(decoded: DecodedIdToken): RawAuthUser {
  return {
    uid: decoded.uid,
    email: decoded.email ?? null,
    displayName: typeof decoded.name === 'string' ? decoded.name : null,
    photoURL: typeof decoded.picture === 'string' ? decoded.picture : null,
  };
}

/**
 * Server-only ID token verifier backed by the Firebase Admin SDK.
 * Import this from `'use server'` modules and route handlers only.
 */
export class FirebaseTokenVerifier implements IAdminTokenVerifier {
  async verifyIdToken(idToken: string | null | undefined): Promise<RawAuthUser> {
    if (!idToken) {
      throw new UnauthenticatedAdminError();
    }

    let decoded: DecodedIdToken;
    try {
      // checkRevoked=true: an already-issued token for a session that has been
      // revoked must stop authorizing mutations immediately, not at expiry.
      decoded = await adminAuth.verifyIdToken(idToken, true);
    } catch (error) {
      const code = getErrorCode(error);
      if (!code || !REVOCATION_LOOKUP_UNAVAILABLE_CODES.has(code)) {
        throw new UnauthenticatedAdminError();
      }
      // No credential available to perform the lookup (see above): retry
      // signature-only. A token that fails that is still rejected.
      console.warn(
        `FirebaseTokenVerifier: revocation lookup unavailable (${code}: ${error instanceof Error ? error.message : String(error)}); falling back to signature-only verification.`
      );
      try {
        decoded = await adminAuth.verifyIdToken(idToken, false);
      } catch {
        throw new UnauthenticatedAdminError();
      }
    }
    return toRawAuthUser(decoded);
  }
}

export const firebaseTokenVerifier = new FirebaseTokenVerifier();
