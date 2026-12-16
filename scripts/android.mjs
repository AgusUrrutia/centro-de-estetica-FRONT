// App Android (Capacitor). Por defecto arma la versión REAL: build de producción (.env.production → API en Vercel, https).
// Con --local arma la de PRUEBA: API de la PC vista desde el emulador (.env.android, http://10.0.2.2:3001) con CAP_DEV=1.
// Uso:  npm run android:apk            → APK debug con la API de Vercel (android/app/build/outputs/apk/debug/app-debug.apk)
//       npm run android:run [-- EMU]   → instala y abre en el emulador (por defecto Pixel_6_API_34)
//       npm run android:local          → instala y abre en el emulador la versión contra la API local
//       npm run android:build          → solo build + copia al proyecto android/
//       npm run android:abrir          → abre el proyecto en Android Studio
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const local = args.includes('--local');
const [accion = 'build', emu = 'Pixel_6_API_34'] = args.filter((a) => a !== '--local');
const env = { ...process.env, CAP_DEV: local ? '1' : '' };
// Gradle necesita saber dónde está el SDK (en esta PC no hay ANDROID_HOME definido)
if (!env.ANDROID_HOME && env.LOCALAPPDATA) env.ANDROID_HOME = path.join(env.LOCALAPPDATA, 'Android', 'Sdk');

const win = process.platform === 'win32';
const correr = (cmd, args, cwd) => {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  // En Windows npx/gradlew son .cmd/.bat: van por la shell, con la ruta entre comillas (la carpeta tiene espacios)
  const r = spawnSync(win && cmd.includes(' ') ? `"${cmd}"` : cmd, args, { stdio: 'inherit', env, cwd, shell: win });
  if (r.status !== 0) { console.error(`\n✘ Falló: ${cmd} (código ${r.status})`); process.exit(r.status || 1); }
};

if (accion === 'abrir') { correr('npx', ['cap', 'open', 'android']); process.exit(0); }
console.log(local ? '▶ Versión de PRUEBA (API local por 10.0.2.2)' : '▶ Versión real (API en Vercel)');
correr('npx', ['vite', 'build', ...(local ? ['--mode', 'android'] : [])]);
if (!existsSync('android')) correr('npx', ['cap', 'add', 'android']);
correr('npx', ['cap', 'sync', 'android']);
if (accion === 'run') correr('npx', ['cap', 'run', 'android', '--target', emu]);
if (accion === 'apk') {
  correr(path.resolve('android', win ? 'gradlew.bat' : 'gradlew'), ['assembleDebug'], 'android');
  console.log('\n✔ APK: android/app/build/outputs/apk/debug/app-debug.apk');
}
