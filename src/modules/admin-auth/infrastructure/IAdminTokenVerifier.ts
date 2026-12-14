import { RawAuthUser } from '../application/VerifyAdminAuthorizationUseCase';

/**
 * Verifies a Firebase ID token on the server and returns the raw account it
 * belongs to. Implementations must throw UnauthenticatedAdminError for a
 * missing, malformed, expired or revoked token. When the revocation lookup
 * cannot run at all because no Admin credential is configured
 * (`app/invalid-credential` / `auth/internal-error` — see
 * FirebaseTokenVerifier), an implementation may fall back to signature-only
 * verification, but must never authorize a token that fails that.
 */
export interface IAdminTokenVerifier {
  verifyIdToken(idToken: string | null | undefined): Promise<RawAuthUser>;
}
