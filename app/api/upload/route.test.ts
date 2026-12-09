// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { put } from '@vercel/blob';
import { AUTHORIZED_ADMIN_EMAILS } from '@/src/modules/admin-auth/domain/AdminUser';
import { firebaseTokenVerifier } from '@/src/modules/admin-auth/infrastructure/FirebaseTokenVerifier';
import { POST } from './route';

vi.mock('@vercel/blob', () => ({
  put: vi.fn(),
}));

vi.mock('@/src/modules/admin-auth/infrastructure/FirebaseTokenVerifier', () => ({
  firebaseTokenVerifier: { verifyIdToken: vi.fn() },
}));

const BLOB_URL = 'https://store.public.blob.vercel-storage.com/cover.png';
const BOUNDARY = 'test-boundary';
const originalBlobToken = process.env.BLOB_READ_WRITE_TOKEN;

interface UploadedFile {
  name: string;
  type: string;
  body?: string;
}

function createRequest(
  file?: UploadedFile,
  token: string | null = 'valid-token'
): NextRequest {
  const headers = new Headers();
  if (token) headers.set('authorization', `Bearer ${token}`);
  headers.set('content-type', `multipart/form-data; boundary=${BOUNDARY}`);

  const body = file
    ? [
        `--${BOUNDARY}`,
        `Content-Disposition: form-data; name="file"; filename="${file.name}"`,
        `Content-Type: ${file.type}`,
        '',
        file.body ?? 'abc',
        `--${BOUNDARY}--`,
        '',
      ].join('\r\n')
    : `--${BOUNDARY}--\r\n`;

  return new NextRequest('http://localhost/api/upload', {
    method: 'POST',
    body,
    headers,
  });
}

function imageFile(
  name = 'cover.png',
  type = 'image/png',
  body = 'abc'
): UploadedFile {
  return { name, type, body };
}

function authorizeAs(email: string = AUTHORIZED_ADMIN_EMAILS[0]) {
  vi.mocked(firebaseTokenVerifier.verifyIdToken).mockResolvedValue({
    uid: 'uid_admin',
    email,
  });
}

describe('POST /api/upload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.BLOB_READ_WRITE_TOKEN;
  });

  afterEach(() => {
    if (originalBlobToken === undefined) {
      delete process.env.BLOB_READ_WRITE_TOKEN;
    } else {
      process.env.BLOB_READ_WRITE_TOKEN = originalBlobToken;
    }
  });

  it('rejects the request when no bearer token is present', async () => {
    const res = await POST(createRequest(imageFile(), null));

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ success: false });
    expect(firebaseTokenVerifier.verifyIdToken).toHaveBeenCalledWith(null);
    expect(put).not.toHaveBeenCalled();
  });

  it('rejects a verified account outside the admin allowlist', async () => {
    authorizeAs('intruder@example.com');

    const res = await POST(createRequest(imageFile()));

    expect(res.status).toBe(401);
    expect(put).not.toHaveBeenCalled();
  });

  it('rejects a request without a file', async () => {
    authorizeAs();

    const res = await POST(createRequest());

    expect(res.status).toBe(400);
  });

  it('rejects disallowed content types', async () => {
    authorizeAs();

    const res = await POST(createRequest(imageFile('notes.txt', 'text/plain')));

    expect(res.status).toBe(415);
  });

  it('rejects files larger than 5 MB', async () => {
    authorizeAs();

    const res = await POST(
      createRequest(imageFile('huge.png', 'image/png', 'a'.repeat(5 * 1024 * 1024 + 1)))
    );

    expect(res.status).toBe(413);
  });

  it('uploads an authorized image and sanitizes the object name', async () => {
    authorizeAs();
    process.env.BLOB_READ_WRITE_TOKEN = 'blob-token';
    vi.mocked(put).mockResolvedValueOnce({ url: BLOB_URL } as unknown as Awaited<ReturnType<typeof put>>);

    const res = await POST(createRequest(imageFile('../../evil cover.png')));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, url: BLOB_URL });

    const [objectName, , options] = vi.mocked(put).mock.calls[0];
    expect(objectName).toMatch(/^\d+-evil_cover\.png$/);
    expect(options).toMatchObject({ access: 'public', contentType: 'image/png' });
  });

  it('returns a data URL fallback when no blob token is configured', async () => {
    authorizeAs();

    const res = await POST(createRequest(imageFile()));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.url).toMatch(/^data:image\/png;base64,/);
    expect(put).not.toHaveBeenCalled();
  });

  it('does not leak provider error details when the upload fails', async () => {
    authorizeAs();
    process.env.BLOB_READ_WRITE_TOKEN = 'blob-token';
    vi.mocked(put).mockRejectedValueOnce(new Error('store.public.blob.vercel-storage.com denied'));

    const res = await POST(createRequest(imageFile()));

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error).toBe('Error al subir la imagen.');
  });
});
