import { defineConfig } from 'vite';

export default defineConfig({
  base: '/portfolio-website-dedicated/',
  build: { rollupOptions: { input: { main: 'index.html', legacy: 'legacy.html' } } },
  server: {
    watch: {
      ignored: [
        '**/dist/**',
        '**/dist-foundry/**',
        '**/test-results/**',
        '**/tmp/**',
        '**/refimgs/**',
        '**/.git/**',
        '**/*.zip',
        '**/updated-3d-assets/**',
        '**/3D-assets/**',
        '**/checkpoints/**',
        '**/*.py',
        '**/*.blend',
      ],
    },
  },
});
