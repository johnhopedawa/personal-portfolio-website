import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Static build, served by nginx in production (see Dockerfile).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: true },
});
