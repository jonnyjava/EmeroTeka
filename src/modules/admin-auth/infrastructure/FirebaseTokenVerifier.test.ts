import { describe, it, expect, vi, beforeEach } from 'vitest';
import { adminAuth } from '@/src/lib/firebase-admin';
import { UnauthenticatedAdminError } from '../domain/AdminUser';
import { FirebaseTokenVerifier } from './FirebaseTokenVerifier';

vi.mock('@/src/lib/firebase-admin', () => ({
  adminAuth: { verifyIdToken: vi.fn() },
}));

type DecodedToken = Awaited<ReturnType<typeof adminAuth.verifyIdToken>>;

describe('FirebaseTokenVerifier', () => {
  const verifier = new FirebaseTokenVerifier();

  beforeEach(() => {
    vi.clearAllMocks();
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

  it('rejects a revoked session', async () => {
    vi.mocked(adminAuth.verifyIdToken).mockRejectedValueOnce(
      new Error('FirebaseAuthError: The user\'s credential is no longer valid.')
    );

    await expect(verifier.verifyIdToken('revoked-token')).rejects.toBeInstanceOf(
      UnauthenticatedAdminError
    );
  });

  it('fails closed when the revocation lookup itself errors', async () => {
    vi.mocked(adminAuth.verifyIdToken).mockRejectedValueOnce(
      new Error('FirebaseAuthError: internal-error')
    );

    await expect(verifier.verifyIdToken('id-token')).rejects.toBeInstanceOf(
      UnauthenticatedAdminError
    );
  });
});
