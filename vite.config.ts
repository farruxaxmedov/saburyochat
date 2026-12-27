import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    proxy: {
      '/tikfinity-ws': {
        target: 'ws://127.0.0.1:21213',
        ws: true,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/tikfinity-ws/, ''),
      },
    },
  },
});
