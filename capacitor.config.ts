// Configuración de Capacitor (app Android). Empaqueta dist/ (el mismo build web) dentro de la app.
// CAP_DEV=1 (solo `npm run android:local`): permite llamar a una API http:// (la de la PC desde el emulador: 10.0.2.2).
// La versión real usa la API https de Vercel y esto queda apagado.
import type { CapacitorConfig } from '@capacitor/cli';

const dev = process.env.CAP_DEV === '1';

const config: CapacitorConfig = {
  appId: 'com.centroestetica.app',
  appName: 'Centro de Estética',
  webDir: 'dist',
  server: dev ? { cleartext: true } : {},
  // Android 15+ dibuja la app detrás de la barra de estado/navegación: 'auto' le agrega los márgenes del sistema.
  android: { allowMixedContent: dev, adjustMarginsForEdgeToEdge: 'auto' },
};
export default config;
