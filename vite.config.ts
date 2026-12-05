import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// base './' lets the built site work from any folder: GitHub Pages, Render, or any static host.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const appName = env.VITE_APP_NAME || 'Daily Bible';
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      { name: 'app-name', transformIndexHtml: (html: string) => html.replace('%APP_NAME%', appName.replace(/[<&>"]/g, '')) },
    ],
    server: {
      port: 3000,
      host: '0.0.0.0',
      // `npm run dev:local` starts the accounts server too; forward /api to it.
      proxy: process.env.VITE_DEV_API ? { '/api': process.env.VITE_DEV_API } : undefined,
    },
  };
});
