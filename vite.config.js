import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const backendUrl = env.VITE_API_URL || 'http://localhost:43827';
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': new URL('./', import.meta.url).pathname,
      }, },
    optimizeDeps: {
      exclude: ['maplibre-gl'],
    },
    server: {
      hmr: env.DISABLE_HMR !== 'true',
      watch: env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api': backendUrl,
        '/user': backendUrl,
      }, },
  };
});
