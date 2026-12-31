import type { NextConfig } from 'next';

const config: NextConfig = {
  serverExternalPackages: ['pdfkit', 'sharp', 'bullmq', 'ioredis', '@vladmandic/human', '@tensorflow/tfjs', '@tensorflow/tfjs-backend-wasm'],
  experimental: { serverActions: { bodySizeLimit: '25mb' } },
  // GNAKRY ID fait face au serveur d'identité : mêmes adresse et cookies pour nos pages et l'OpenID Connect.
  async rewrites() {
    const idp = process.env.LOGTO_INTERNAL_URL ?? 'http://localhost:3301';
    return [
      { source: '/oidc/:path*', destination: `${idp}/oidc/:path*` },
      { source: '/api/experience/:path*', destination: `${idp}/api/experience/:path*` },
      { source: '/v1/:path*', destination: '/api/v1/:path*' },
    ];
  },
  async redirects() {
    return [
      { source: '/sign-in', destination: '/connexion', permanent: false },
      { source: '/register', destination: '/connexion?creation=1', permanent: false },
    ];
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'Permissions-Policy', value: 'camera=(self), microphone=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
    ] }];
  },
};
export default config;
