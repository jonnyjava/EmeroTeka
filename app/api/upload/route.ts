import { put } from '@vercel/blob';
import { NextResponse, NextRequest } from 'next/server';
import { VerifyAdminTokenUseCase } from '@/src/modules/admin-auth/application/VerifyAdminTokenUseCase';
import { firebaseTokenVerifier } from '@/src/modules/admin-auth/infrastructure/FirebaseTokenVerifier';

// Composition root for the upload route (server-side only).
const verifyAdminTokenUseCase = new VerifyAdminTokenUseCase(firebaseTokenVerifier);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

function getBearerToken(request: NextRequest): string | null {
  const header = request.headers.get('authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() || null : null;
}

function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'upload';
  const safe = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return (safe || 'upload').slice(0, 120);
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWithAscii(bytes: Uint8Array, offset: number, ascii: string): boolean {
  if (bytes.length < offset + ascii.length) return false;
  for (let i = 0; i < ascii.length; i += 1) {
    if (bytes[offset + i] !== ascii.charCodeAt(i)) return false;
  }
  return true;
}

/**
 * Sniffs the real image format from the leading bytes. The browser-supplied
 * file.type is only a claim, so a text file renamed to .png must not be
 * stored as a cover.
 */
function detectImageType(bytes: Uint8Array): string | null {
  if (PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) return 'image/png';

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  if (startsWithAscii(bytes, 0, 'GIF87a') || startsWithAscii(bytes, 0, 'GIF89a')) {
    return 'image/gif';
  }

  if (startsWithAscii(bytes, 0, 'RIFF') && startsWithAscii(bytes, 8, 'WEBP')) {
    return 'image/webp';
  }

  if (
    startsWithAscii(bytes, 4, 'ftyp') &&
    (startsWithAscii(bytes, 8, 'avif') || startsWithAscii(bytes, 8, 'avis'))
  ) {
    return 'image/avif';
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    try {
      await verifyAdminTokenUseCase.execute(getBearerToken(req));
    } catch {
      return NextResponse.json(
        { success: false, error: 'No autorizado. Inicia sesión como administrador.' },
        { status: 401 }
      );
    }

    const form = await req.formData();
    const entry = form.get('file');
    if (!entry || typeof entry === 'string') {
      return NextResponse.json(
        { success: false, error: 'No se ha proporcionado ningún archivo.' },
        { status: 400 }
      );
    }
    const file = entry;

    if (file.size === 0) {
      return NextResponse.json(
        { success: false, error: 'El archivo está vacío.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { success: false, error: 'La imagen no puede superar los 5 MB.' },
        { status: 413 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Formato no permitido. Usa JPEG, PNG, WebP, GIF o AVIF.',
        },
        { status: 415 }
      );
    }

    const uploadName = `${Date.now()}-${sanitizeFileName(file.name)}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const detectedType = detectImageType(bytes);
    if (!detectedType) {
      return NextResponse.json(
        { success: false, error: 'El archivo no es una imagen válida.' },
        { status: 415 }
      );
    }

    if (detectedType !== file.type) {
      return NextResponse.json(
        {
          success: false,
          error: 'El contenido del archivo no coincide con el formato declarado.',
        },
        { status: 415 }
      );
    }

    // Fallback for development/testing if BLOB_READ_WRITE_TOKEN is not set
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      const base64 = Buffer.from(bytes).toString('base64');
      const dataUrl = `data:${detectedType};base64,${base64}`;
      return NextResponse.json({ success: true, url: dataUrl });
    }

    const blob = await put(uploadName, Buffer.from(bytes), {
      access: 'public',
      contentType: detectedType,
    });

    return NextResponse.json({ success: true, url: blob.url });
  } catch (error: unknown) {
    // Log the detail, never return it: upload failures can expose paths or
    // provider responses, and the client only needs the generic message.
    console.error('Vercel Blob upload error:', error);
    return NextResponse.json(
      { success: false, error: 'Error al subir la imagen.' },
      { status: 500 }
    );
  }
}
