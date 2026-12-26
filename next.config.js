/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // The hero is pre-encoded at build time; use faster encoding for other images.
    formats: ["image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 365, // 1 year
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [],
    unoptimized: false,
  },
  async redirects() {
    return [
      {
        source: '/services/energeiakes-therapeies',
        destination: '/services/enallaktikes-therapeies',
        permanent: true,
      },
    ]
  },
  async headers() {
    const isProd = process.env.NODE_ENV === 'production';
    return [
      {
        // Generated filenames contain a content hash and can be cached indefinitely.
        source: '/images/generated/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/(.*)',
        headers: [
          {
            // Browsers ignore this over plain HTTP, so local development is unaffected.
            key: 'Strict-Transport-Security',
            value: 'max-age=15552000', // 180 days
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "form-action 'self'",
              // Development-friendly CSP - less restrictive for localhost
              `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${isProd ? "https://maps.googleapis.com https://maps.gstatic.com" : "'unsafe-eval' 'unsafe-inline' http://localhost:* 'self'"}`,
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://maps.googleapis.com", // Keep for CSS-in-JS compatibility
              "img-src 'self' data: blob: https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com",
              "connect-src 'self' https://maps.googleapis.com https://maps.gstatic.com",
              "font-src 'self' data: https://fonts.gstatic.com",
              "frame-src 'self' https://www.google.com https://maps.google.com",
              "media-src 'self'",
              "object-src 'none'",
              "worker-src 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },
}

module.exports = nextConfig
