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

const ascii = (value: string) => Array.from(value, (char) => char.charCodeAt(0));

// Real signatures: the route sniffs the bytes, so fixtures cannot be text.
const SIGNATURES: Record<string, number[]> = {
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  'image/jpeg': [0xff, 0xd8, 0xff, 0xe0],
  'image/gif': ascii('GIF89a'),
  'image/webp': [...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP')],
  'image/avif': [0, 0, 0, 0x20, ...ascii('ftypavif')],
};

interface UploadedFile {
  name: string;
  type: string;
  bytes: Uint8Array;
}

const encode = (text: string) => new TextEncoder().encode(text);

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const merged = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    merged.set(part, offset);
    offset += part.length;
  }
  return merged;
}

function createRequest(
  file?: UploadedFile,
  token: string | null = 'valid-token'
): NextRequest {
  const headers = new Headers();
  if (token) headers.set('authorization', `Bearer ${token}`);
  headers.set('content-type', `multipart/form-data; boundary=${BOUNDARY}`);

  const body = file
    ? concatBytes(
        encode(
          `--${BOUNDARY}\r\n` +
            `Content-Disposition: form-data; name="file"; filename="${file.name}"\r\n` +
            `Content-Type: ${file.type}\r\n\r\n`
        ),
        file.bytes,
        encode(`\r\n--${BOUNDARY}--\r\n`)
      )
    : encode(`--${BOUNDARY}--\r\n`);

  return new NextRequest('http://localhost/api/upload', {
    method: 'POST',
    // Node's BodyInit union does not accept a plain Uint8Array in this TS
    // version, though undici reads it correctly at runtime.
    body: body as unknown as BodyInit,
    headers,
  });
}

/**
 * Builds a fixture whose bytes match its declared type by default. Pass
 * `bytes` explicitly to simulate spoofed or mismatched content.
 */
function imageFile(
  name = 'cover.png',
  type = 'image/png',
  bytes?: Uint8Array
): UploadedFile {
  return {
    name,
    type,
    bytes: bytes ?? Uint8Array.from(SIGNATURES[type] ?? ascii('abc')),
  };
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
      createRequest(
        imageFile('huge.png', 'image/png', new Uint8Array(5 * 1024 * 1024 + 1))
      )
    );

    expect(res.status).toBe(413);
  });

  it('rejects bytes that are not an image even when the type is allowed', async () => {
    authorizeAs();

    const res = await POST(
      createRequest(imageFile('fake.png', 'image/png', Uint8Array.from(ascii('abc'))))
    );

    expect(res.status).toBe(415);
    expect(await res.json()).toMatchObject({
      error: 'El archivo no es una imagen válida.',
    });
    expect(put).not.toHaveBeenCalled();
  });

  it('rejects bytes that contradict the declared image type', async () => {
    authorizeAs();

    const res = await POST(
      createRequest(imageFile('cover.png', 'image/png', Uint8Array.from(SIGNATURES['image/jpeg'])))
    );

    expect(res.status).toBe(415);
    expect(await res.json()).toMatchObject({
      error: 'El contenido del archivo no coincide con el formato declarado.',
    });
    expect(put).not.toHaveBeenCalled();
  });

  it('accepts every allowed image format', async () => {
    authorizeAs();

    for (const type of Object.keys(SIGNATURES)) {
      const res = await POST(createRequest(imageFile('cover', type)));
      expect(res.status).toBe(200);
      expect((await res.json()).url).toMatch(
        new RegExp(`^data:${type.replace('/', '\\/')};base64,`)
      );
    }
  });

  it('uploads an authorized image and sanitizes the object name', async () => {
    authorizeAs();
    process.env.BLOB_READ_WRITE_TOKEN = 'blob-token';
    vi.mocked(put).mockResolvedValueOnce({ url: BLOB_URL } as unknown as Awaited<ReturnType<typeof put>>);

    const res = await POST(createRequest(imageFile('../../evil cover.png')));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, url: BLOB_URL });

    const [objectName, payload, options] = vi.mocked(put).mock.calls[0];
    expect(objectName).toMatch(/^\d+-evil_cover\.png$/);
    expect(payload).toBeInstanceOf(Uint8Array);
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
