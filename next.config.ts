import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  turbopack: {},
  typescript: {
    ignoreBuildErrors: false,
  },
  allowedDevOrigins: [
    'ais-dev-fxiodx24fdw2squzm23t42-139470538515.europe-west2.run.app',
    '*.europe-west2.run.app',
    '*.run.app',
  ],
  // Remote image allowlist: the placeholder host plus the Vercel Blob host that
  // /api/upload returns. The Blob store id is only known at runtime, so the
  // pattern is the wildcard subdomain (picomatch `*` does not cross a dot).
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**', // This allows any path under the hostname
      },
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  transpilePackages: ['motion'],
  webpack: (config, {dev}) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;
