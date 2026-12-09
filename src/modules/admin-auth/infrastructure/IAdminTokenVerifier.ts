import { RawAuthUser } from '../application/VerifyAdminAuthorizationUseCase';

/**
 * Verifies a Firebase ID token on the server and returns the raw account it
 * belongs to. Implementations must throw UnauthenticatedAdminError for a
 * missing, malformed, expired or revoked token, and must never authorize when
 * the revocation lookup itself fails.
 */
export interface IAdminTokenVerifier {
  verifyIdToken(idToken: string | null | undefined): Promise<RawAuthUser>;
}
