import type { NextConfig } from 'next';

const API_ORIGIN = process.env.API_ORIGIN ?? 'http://localhost:4000';

const config: NextConfig = {
  transpilePackages: ['@devskill/ui'],
  poweredByHeader: false,
  // The API is served through this origin so auth cookies are first-party and no CORS is needed.
  async rewrites() {
    return [
      { source: '/api/auth/:path*', destination: `${API_ORIGIN}/api/auth/:path*` },
      { source: '/api/v1/:path*', destination: `${API_ORIGIN}/api/v1/:path*` },
      { source: '/api/docs/:path*', destination: `${API_ORIGIN}/api/docs/:path*` },
      { source: '/api/docs', destination: `${API_ORIGIN}/api/docs` },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default config;
