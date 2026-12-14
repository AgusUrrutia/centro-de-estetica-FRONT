import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  plugins: [vue(), ...(mode === 'demo' ? [viteSingleFile()] : [])],
  base: './', // rutas relativas: sirve igual en un subdirectorio del hosting y dentro de la app Android (Capacitor)
  server: { port: 5173, host: true }, // host: true → accesible desde el celular/emulador en la red local
  // Demo: un único index.html (JS y CSS embebidos) en dist-demo/, que se abre con doble clic
  build: mode === 'demo' ? { outDir: 'dist-demo', emptyOutDir: true, copyPublicDir: false } : {},
}));
