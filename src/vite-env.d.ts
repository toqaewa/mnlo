/// <reference types="vite-plugin-pwa/react" />

declare const __MNLO_SUPABASE__: { url: string; key: string } | null;
declare const __MNLO_DEV_MOCK__: boolean;
declare const __MNLO_CATALOG__: import('./domain/catalog').ExerciseCatalog;
declare const __MNLO_YOGA_IMAGES__: ReturnType<typeof import('../config/yoga-images').selectYogaImages>;
