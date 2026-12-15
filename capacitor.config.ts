// Configuración de Capacitor (app Android). Empaqueta dist/ (el mismo build web) dentro de la app.
// CAP_DEV=1 (scripts android:*): permite llamar a una API http:// (la de la PC desde el emulador: 10.0.2.2).
// En producción la API tiene que ser https:// y esto queda apagado.
import type { CapacitorConfig } from '@capacitor/cli';

const dev = process.env.CAP_DEV === '1';

const config: CapacitorConfig = {
  appId: 'com.centroestetica.app',
  appName: 'Centro de Estética',
  webDir: 'dist',
  server: dev ? { cleartext: true } : {},
  android: { allowMixedContent: dev },
};
export default config;
