import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export const browserTargets = ['chrome100', 'edge100', 'firefox100', 'safari15.4'];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'MTMS_');
  const target = env.MTMS_BACKEND_TARGET || 'http://localhost:3000';
  const proxy = {
    '/api/v1': { target, changeOrigin: false },
    '/socket.io': { target, changeOrigin: false, ws: true },
  };
  return {
    plugins: [react()],
    server: { host: 'localhost', port: 5173, strictPort: true, proxy },
    preview: { host: 'localhost', port: 4173, strictPort: true, proxy },
    build: { target: browserTargets, cssTarget: browserTargets, modulePreload: { polyfill: true } },
    optimizeDeps: { esbuildOptions: { target: browserTargets } },
  };
});
