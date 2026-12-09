import { describe, it, expect, vi, beforeEach } from 'vitest';
import { requireAdminIdToken } from './requireAdminIdToken';
import { firebaseAuthService } from '../infrastructure/FirebaseAuthService';

vi.mock('@/src/modules/admin-auth/infrastructure/FirebaseAuthService', () => ({
  firebaseAuthService: { getIdToken: vi.fn() },
}));

describe('requireAdminIdToken', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the freshly minted token', async () => {
    vi.mocked(firebaseAuthService.getIdToken).mockResolvedValueOnce('id-token-123');

    await expect(requireAdminIdToken()).resolves.toBe('id-token-123');
    expect(firebaseAuthService.getIdToken).toHaveBeenCalledTimes(1);
  });

  it('throws a user-facing error when there is no signed-in admin', async () => {
    vi.mocked(firebaseAuthService.getIdToken).mockResolvedValueOnce(null);

    await expect(requireAdminIdToken()).rejects.toThrow(/Sesión no válida/);
  });
});
