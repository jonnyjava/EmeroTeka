import { describe, expect, it } from 'vitest';
// Next's own matcher, the same one `image-loader` uses to gate `<Image src>`.
import { hasRemoteMatch } from 'next/dist/shared/lib/match-remote-pattern';
import nextConfig from './next.config';

const remotePatterns = nextConfig.images?.remotePatterns ?? [];
const isAllowed = (rawUrl: string) => hasRemoteMatch([], remotePatterns, new URL(rawUrl));

describe('next.config images.remotePatterns', () => {
  it('allows the picsum placeholder host', () => {
    expect(isAllowed('https://picsum.photos/seed/catalogo/800/600')).toBe(true);
  });

  it('allows the Vercel Blob URLs that /api/upload returns', () => {
    expect(
      isAllowed(
        'https://x7k2m9q1abc.public.blob.vercel-storage.com/covers/1700000000000-portada.jpg'
      )
    ).toBe(true);
  });

  it('does not allow the apex Blob host or a foreign host', () => {
    expect(isAllowed('https://public.blob.vercel-storage.com/cover.jpg')).toBe(false);
    expect(isAllowed('https://example.com/portada.jpg')).toBe(false);
  });

  it('keeps the allowlist HTTPS-only', () => {
    expect(
      isAllowed('http://x7k2m9q1abc.public.blob.vercel-storage.com/covers/portada.jpg')
    ).toBe(false);
  });
});
