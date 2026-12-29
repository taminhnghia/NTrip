import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

const pkg = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8')) as {
  name: string;
  version: string;
};

const rawCommit = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || 'local').trim();
const shortCommit = (rawCommit || 'local').slice(0, 7);
const buildTime = new Date().toISOString();
const buildEnv = (process.env.VITE_APP_MODE || process.env.NTRIP_ENV || 'PUBLIC_DEMO').trim().toUpperCase();

export default defineConfig(() => {
  return {
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_ID__: JSON.stringify(shortCommit),
      __BUILD_TIME__: JSON.stringify(buildTime),
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
          // Emit non-sensitive public build metadata file
          if (fs.existsSync(distDir)) {
            const buildMeta = {
              app: pkg.name.toUpperCase(),
              version: pkg.version,
              commit: shortCommit,
              builtAt: buildTime,
              environment: ['DEMO', 'PUBLIC_DEMO', 'DEVELOPMENT', 'STAGING', 'PRODUCTION'].includes(buildEnv) ? buildEnv : 'PUBLIC_DEMO',
            };
            fs.writeFileSync(path.resolve(distDir, 'build-meta.json'), JSON.stringify(buildMeta, null, 2));
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    build: {
      chunkSizeWarningLimit: 650,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules')) {
              if (id.includes('react-router')) return 'router-vendor';
              if (id.includes('lucide-react')) return 'icons-vendor';
              if (id.includes('date-fns')) return 'date-vendor';
              if (id.includes('zod') || id.includes('zustand')) return 'state-vendor';
              if (id.includes('react-dom') || id.includes('/react/')) return 'react-vendor';
              if (id.includes('leaflet')) return 'leaflet-vendor';
              return;
            }
            if (id.includes('/src/locales/vi.')) return 'locale-vi';
            if (id.includes('/src/locales/en.')) return 'locale-en';
            if (id.includes('/src/locales/zh.')) return 'locale-zh';
            if (id.includes('/src/locales/ja.')) return 'locale-ja';
            if (id.includes('/src/locales/ko')) return 'locale-ko';
            if (id.includes('/src/locales/es')) return 'locale-es';
            if (id.includes('/src/data/')) return 'catalog-data';
            if (id.includes('/src/core/v8/')) return 'v8-core';
          },
        },
      },
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
