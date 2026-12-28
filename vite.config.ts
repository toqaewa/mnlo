import { existsSync, readdirSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import exercises from './catalog/exercises.json' with { type: 'json' };
import { readSupabaseConfig } from './config/supabase-env.ts';
import { selectYogaImages } from './config/yoga-images.ts';
import { selectCatalog, validateCatalog } from './src/domain/catalog.ts';

export default defineConfig(({ command, isPreview, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const useDevMock = command === 'serve' && !isPreview && env.VITE_DEV_MOCK === 'true';
  const supabase = useDevMock ? null : readSupabaseConfig(env);
  const catalog = selectCatalog(validateCatalog(exercises), useDevMock);
  const yogaImages = selectYogaImages(useDevMock);
  const base = command === 'build' || isPreview ? '/mnlo/' : '/';

  if (command === 'build') {
    const directory = new URL('./public/exercises/', import.meta.url);
    const files = new Set(existsSync(directory) ? readdirSync(directory) : []);
    for (const { image } of [...catalog.exercises, ...yogaImages]) {
      if (!files.delete(image.slice('exercises/'.length))) {
        throw new Error(`Отсутствует утверждённая иллюстрация: ${image}`);
      }
    }
    if (files.size) throw new Error('В public/exercises есть файлы без утверждённой записи каталога.');
  }

  return {
    base,
    envPrefix: [],
    plugins: [
      react(),
      VitePWA({
        injectRegister: false,
        registerType: 'prompt',
        manifest: {
          id: base,
          name: 'Мило',
          short_name: 'Мило',
          description: 'Двигайся в своём темпе',
          lang: 'ru',
          start_url: base,
          scope: base,
          display: 'standalone',
          background_color: '#f8f5f0',
          theme_color: '#f8f5f0',
          icons: [
            { src: 'icons/mnlo-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icons/mnlo-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icons/mnlo-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // The first open page needs precached route chunks before its next navigation.
          clientsClaim: true,
          globPatterns: ['**/*.{html,js,css,woff,woff2,webp,png,webmanifest}'],
          navigateFallback: 'index.html',
          navigateFallbackAllowlist: [/^\/mnlo\//],
          // Store only build assets. Auth and user data remain on their normal network paths.
          runtimeCaching: [],
        },
      }),
    ],
    define: {
      __MNLO_SUPABASE__: JSON.stringify(supabase),
      __MNLO_DEV_MOCK__: JSON.stringify(useDevMock),
      __MNLO_CATALOG__: JSON.stringify(catalog),
      __MNLO_YOGA_IMAGES__: JSON.stringify(yogaImages),
    },
  };
});
