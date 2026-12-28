/** @type {import('next').NextConfig} */
const { createHash } = require('crypto');
const { readdirSync, readFileSync } = require('fs');
const { join } = require('path');

// Listing our own entries replaces next-pwa's list of `public/`, so the pictures a
// screen needs with no signal (Rep and the body map) are listed here by content.
const art = (dir) =>
  readdirSync(join(__dirname, 'public', dir))
    .filter((file) => file.endsWith('.webp'))
    .map((file) => ({
      url: `/${dir}/${file}`,
      revision: createHash('md5').update(readFileSync(join(__dirname, 'public', dir, file))).digest('hex'),
    }));

const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  // This file is not served, and one 404 in the precache list stops the whole worker installing.
  buildExcludes: [/app-build-manifest\.json$/],
  // Any navigation we haven't cached falls back to a page that says what is
  // safe rather than the browser's error screen. `/home` was the previous
  // fallback and was wrong in one specific way: it renders a *stale* dashboard
  // as though it were live.
  fallbacks: { document: '/offline' },
  // Precache the five tab routes rather than waiting for each to be visited
  // once. Someone who installs the app and walks into a basement gym has
  // typically opened two of them.
  additionalManifestEntries: [
    ...['/home', '/workout', '/ranks', '/friends', '/profile', '/offline'].map((url) => ({
      url,
      revision: process.env.NEXT_PUBLIC_BUILD_ID || String(Date.now()),
    })),
    ...art('rep'),
    ...art('body'),
  ],
  runtimeCaching: [
    // API reads: serve fresh when possible, fall back to the last good response
    // so the app still has plans, history and profile data with no connection.
    // Writes are never cached — they go through the outbox in lib/offline.ts.
    {
      urlPattern: /\/api\/.*$/i,
      method: 'GET',
      handler: 'NetworkFirst',
      options: {
        cacheName: 'reprush-api',
        networkTimeoutSeconds: 5,
        expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 },
        cacheableResponse: { statuses: [200] },
      },
    },
    // App shell / pages.
    {
      urlPattern: ({ request }) => request.mode === 'navigate',
      handler: 'NetworkFirst',
      options: {
        cacheName: 'reprush-pages',
        networkTimeoutSeconds: 5,
        expiration: { maxEntries: 60, maxAgeSeconds: 30 * 24 * 60 * 60 },
      },
    },
    // Build assets are content-hashed, so they can be served straight from cache.
    {
      urlPattern: /\/_next\/static\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'reprush-static',
        expiration: { maxEntries: 300, maxAgeSeconds: 365 * 24 * 60 * 60 },
      },
    },
    {
      urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp|ico|woff2?)$/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'reprush-assets',
        expiration: { maxEntries: 120, maxAgeSeconds: 365 * 24 * 60 * 60 },
      },
    },
  ],
});

const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['localhost'],
  },
};

module.exports = withPWA(nextConfig);
