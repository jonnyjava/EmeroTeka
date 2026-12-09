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

    // Fallback for development/testing if BLOB_READ_WRITE_TOKEN is not set
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const base64 = buffer.toString('base64');
      const dataUrl = `data:${file.type};base64,${base64}`;
      return NextResponse.json({ success: true, url: dataUrl });
    }

    const blob = await put(uploadName, file, {
      access: 'public',
      contentType: file.type,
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
