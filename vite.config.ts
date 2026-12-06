/**
 * إعدادات Vite (أداة التشغيل والبناء):
 *  - react: دعم JSX/React.
 *  - tailwindcss: توليد كلاسات Tailwind.
 *  - VitePWA: يولّد ملف manifest و Service Worker ليصبح التطبيق قابلًا للتثبيت ويعمل بدون إنترنت.
 *  - resolve-app-url-meta: يستبدل عنوان المعاينة القديم في index.html بعنوان الموقع الفعلي عند البناء.
 */
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        // ملفات ثابتة تُخزَّن للعمل بدون إنترنت
        includeAssets: [
          'favicon.ico',
          'favicon-16x16.png',
          'favicon-32x32.png',
          'favicon-64x64.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'og-image.png',
          'og-square.png',
          'assets/wird-logo-transparent.png',
        ],
        manifest: {
          id: '/',
          name: 'ورد — متابعة الورد القرآني اليومي',
          short_name: 'ورد',
          description:
            'منصة متابعة الورد القرآني اليومي للطلاب والمشرفين — تسجيل الحفظ والضبط والمراجعة الكبرى والصغرى ومتابعة الإنجاز والأهداف.',
          lang: 'ar',
          dir: 'rtl',
          theme_color: '#12161f',
          background_color: '#ffffff',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        // Workbox: قواعد التخزين المؤقت في Service Worker (الخطوط تُخزَّن لسنة)
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
          resolveTempFolder: () =>
            path.resolve(import.meta.dirname, 'node_modules/.vite-pwa'),
        },
      }),
      // عنوان الموقع مكتوب في index.html (وسوم المشاركة og: و canonical).
      // لاستخدام نطاق آخر دون تعديل الملف: APP_URL=https://your-domain.com npm run build
      {
        name: 'resolve-app-url-meta',
        transformIndexHtml(html: string) {
          const appUrl = process.env.APP_URL?.replace(/\/+$/, '');
          if (!appUrl) return html;
          return html.replaceAll(
            'https://wird-app.bbrys005.workers.dev',
            appUrl
          );
        },
      },
    ],
  };
});
