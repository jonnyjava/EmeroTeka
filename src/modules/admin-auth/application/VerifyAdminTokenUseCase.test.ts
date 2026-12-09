import { describe, it, expect, vi } from 'vitest';
import { VerifyAdminTokenUseCase } from './VerifyAdminTokenUseCase';
import { IAdminTokenVerifier } from '../infrastructure/IAdminTokenVerifier';
import {
  AUTHORIZED_ADMIN_EMAILS,
  UnauthenticatedAdminError,
  UnauthorizedAdminError,
} from '../domain/AdminUser';
import { RawAuthUser } from './VerifyAdminAuthorizationUseCase';

const AUTHORIZED_EMAIL = AUTHORIZED_ADMIN_EMAILS[0];

function createVerifier(rawUser: RawAuthUser): IAdminTokenVerifier {
  return { verifyIdToken: vi.fn().mockResolvedValue(rawUser) };
}

describe('VerifyAdminTokenUseCase', () => {
  it('returns the admin user for a valid token of an allowlisted account', async () => {
    const verifier = createVerifier({
      uid: 'uid_123',
      email: AUTHORIZED_EMAIL,
      displayName: 'Admin',
      photoURL: null,
    });
    const useCase = new VerifyAdminTokenUseCase(verifier);

    const user = await useCase.execute('valid-token');

    expect(verifier.verifyIdToken).toHaveBeenCalledWith('valid-token');
    expect(user).toMatchObject({ uid: 'uid_123', email: AUTHORIZED_EMAIL });
  });

  it('rejects a token belonging to an account outside the allowlist', async () => {
    const verifier = createVerifier({
      uid: 'uid_456',
      email: 'intruder@example.com',
    });
    const useCase = new VerifyAdminTokenUseCase(verifier);

    await expect(useCase.execute('valid-token')).rejects.toBeInstanceOf(
      UnauthorizedAdminError
    );
    expect(verifier.verifyIdToken).toHaveBeenCalledTimes(1);
  });

  it('propagates unauthenticated errors from the verifier without authorizing', async () => {
    const verifier: IAdminTokenVerifier = {
      verifyIdToken: vi.fn().mockRejectedValue(new UnauthenticatedAdminError()),
    };
    const useCase = new VerifyAdminTokenUseCase(verifier);

    await expect(useCase.execute(undefined)).rejects.toBeInstanceOf(
      UnauthenticatedAdminError
    );
  });

  it('rejects when the token belongs to an account without an email', async () => {
    const verifier = createVerifier({ uid: 'uid_789', email: null });
    const useCase = new VerifyAdminTokenUseCase(verifier);

    await expect(useCase.execute('valid-token')).rejects.toBeInstanceOf(
      UnauthorizedAdminError
    );
  });
});
