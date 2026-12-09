import {
  AdminUser,
  UnauthenticatedAdminError,
  UnauthorizedAdminError,
} from '../domain/AdminUser';
import { IAdminTokenVerifier } from '../infrastructure/IAdminTokenVerifier';
import { RawAuthUser, VerifyAdminAuthorizationUseCase } from './VerifyAdminAuthorizationUseCase';

/**
 * Server-side counterpart of VerifyAdminAuthorizationUseCase: verifies a
 * Firebase ID token, then applies the administrator allowlist.
 *
 * Mutations and uploads must call this before touching data. Throws typed
 * domain errors so composition roots can turn them into a failed response.
 */
export class VerifyAdminTokenUseCase {
  private readonly authorizationUseCase = new VerifyAdminAuthorizationUseCase();

  constructor(private readonly verifier: IAdminTokenVerifier) {}

  async execute(idToken: string | null | undefined): Promise<AdminUser> {
    const rawUser: RawAuthUser = await this.verifier.verifyIdToken(idToken);

    const evaluation = this.authorizationUseCase.execute(rawUser);

    if (evaluation.status === 'authorized') {
      return evaluation.user;
    }

    if (evaluation.status === 'unauthorized') {
      throw new UnauthorizedAdminError(evaluation.attemptedEmail);
    }

    throw new UnauthenticatedAdminError();
  }
}
