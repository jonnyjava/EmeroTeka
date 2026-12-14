import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { adminAuth } from '@/src/lib/firebase-admin';
import { UnauthenticatedAdminError } from '../domain/AdminUser';
import { FirebaseTokenVerifier } from './FirebaseTokenVerifier';

vi.mock('@/src/lib/firebase-admin', () => ({
  adminAuth: { verifyIdToken: vi.fn() },
}));

type DecodedToken = Awaited<ReturnType<typeof adminAuth.verifyIdToken>>;

function codedError(code: string, message: string): Error {
  return Object.assign(new Error(message), { code });
}

describe('FirebaseTokenVerifier', () => {
  const verifier = new FirebaseTokenVerifier();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('verifies with revocation checks enabled and maps the token claims', async () => {
    vi.mocked(adminAuth.verifyIdToken).mockResolvedValueOnce({
      uid: 'uid_123',
      email: 'jonnyjava.net@gmail.com',
      name: 'Jonny Admin',
      picture: 'https://example.com/avatar.png',
    } as unknown as DecodedToken);

    await expect(verifier.verifyIdToken('id-token')).resolves.toEqual({
      uid: 'uid_123',
      email: 'jonnyjava.net@gmail.com',
      displayName: 'Jonny Admin',
      photoURL: 'https://example.com/avatar.png',
    });

    // Second argument must be true so a revoked session stops working now,
    // not when its token expires.
    expect(adminAuth.verifyIdToken).toHaveBeenCalledWith('id-token', true);
  });

  it('returns null for claims the token does not carry', async () => {
    vi.mocked(adminAuth.verifyIdToken).mockResolvedValueOnce({
      uid: 'uid_123',
      email: undefined,
    } as unknown as DecodedToken);

    await expect(verifier.verifyIdToken('id-token')).resolves.toEqual({
      uid: 'uid_123',
      email: null,
      displayName: null,
      photoURL: null,
    });
  });

  it('rejects a missing token without calling the SDK', async () => {
    await expect(verifier.verifyIdToken(null)).rejects.toBeInstanceOf(
      UnauthenticatedAdminError
    );
    await expect(verifier.verifyIdToken(undefined)).rejects.toBeInstanceOf(
      UnauthenticatedAdminError
    );
    expect(adminAuth.verifyIdToken).not.toHaveBeenCalled();
  });

  it('rejects a revoked session without retrying signature-only', async () => {
    vi.mocked(adminAuth.verifyIdToken).mockRejectedValueOnce(
      codedError('auth/id-token-revoked', "The user's credential is no longer valid.")
    );

    await expect(verifier.verifyIdToken('revoked-token')).rejects.toBeInstanceOf(
      UnauthenticatedAdminError
    );
    expect(adminAuth.verifyIdToken).toHaveBeenCalledTimes(1);
    expect(adminAuth.verifyIdToken).toHaveBeenCalledWith('revoked-token', true);
  });

  it('rejects a disabled user without retrying signature-only', async () => {
    vi.mocked(adminAuth.verifyIdToken).mockRejectedValueOnce(
      codedError('auth/user-disabled', 'The user record is disabled.')
    );

    await expect(verifier.verifyIdToken('disabled-token')).rejects.toBeInstanceOf(
      UnauthenticatedAdminError
    );
    expect(adminAuth.verifyIdToken).toHaveBeenCalledTimes(1);
    expect(adminAuth.verifyIdToken).toHaveBeenCalledWith('disabled-token', true);
  });

  // Regression: an unclassified / codeless error must fail closed and not
  // attempt a signature-only retry, since we cannot tell whether it was a
  // lookup problem or a token problem.
  it('fails closed on a codeless verification error without retrying', async () => {
    vi.mocked(adminAuth.verifyIdToken).mockRejectedValueOnce(
      new Error('FirebaseAuthError: internal-error')
    );

    await expect(verifier.verifyIdToken('id-token')).rejects.toBeInstanceOf(
      UnauthenticatedAdminError
    );
    expect(adminAuth.verifyIdToken).toHaveBeenCalledTimes(1);
  });

  // Regression: the Admin app is initialized with only a projectId
  // (src/lib/firebase-admin.ts), so the getUser lookup behind
  // checkRevoked=true always throws app/invalid-credential ("Could not load
  // the default credentials"). Failing closed on that rejected every valid
  // token. The fallback re-verifies signature-only, which needs no credential.
  it('falls back to signature-only verification when no credential is configured', async () => {
    vi.mocked(adminAuth.verifyIdToken)
      .mockRejectedValueOnce(
        codedError(
          'app/invalid-credential',
          'Credential implementation failed to fetch a valid Google OAuth2 access token: Could not load the default credentials.'
        )
      )
      .mockResolvedValueOnce({
        uid: 'uid_123',
        email: 'jonnyjava.net@gmail.com',
      } as unknown as DecodedToken);

    await expect(verifier.verifyIdToken('id-token')).resolves.toEqual({
      uid: 'uid_123',
      email: 'jonnyjava.net@gmail.com',
      displayName: null,
      photoURL: null,
    });
    expect(adminAuth.verifyIdToken).toHaveBeenNthCalledWith(1, 'id-token', true);
    expect(adminAuth.verifyIdToken).toHaveBeenNthCalledWith(2, 'id-token', false);
    expect(vi.mocked(console.warn)).toHaveBeenCalledWith(
      expect.stringContaining('app/invalid-credential')
    );
  });

  it('rejects when the signature-only fallback also fails', async () => {
    vi.mocked(adminAuth.verifyIdToken)
      .mockRejectedValueOnce(codedError('app/invalid-credential', 'revocation lookup failed'))
      .mockRejectedValueOnce(codedError('auth/argument-error', 'invalid signature'));

    await expect(verifier.verifyIdToken('id-token')).rejects.toBeInstanceOf(
      UnauthenticatedAdminError
    );
    expect(adminAuth.verifyIdToken).toHaveBeenCalledTimes(2);
    expect(adminAuth.verifyIdToken).toHaveBeenNthCalledWith(2, 'id-token', false);
  });
});
