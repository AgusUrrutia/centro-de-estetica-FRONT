# Contexto para agentes — Web/Android de App Estética (repo centro-de-estetica-FRONT)

Front de una app de gestión para **centros de estética multi-salón** (marca blanca): agenda (FullCalendar) vinculada a Google,
registrar atención con material usado, stock, compras, costos y precios, gastos, reportes, clientas y usuarios.
Es la **web (PC)** y, empaquetada con **Capacitor 7** (`android/`), la **app Android**. Consume la API del repo
**centro-de-estetica-BACK** (producción: https://centro-de-estetica-back.vercel.app/api). Detalle: **`README.md`**.

## Lo esencial
- Vue 3 + Vite 6 (Node 20.11: no usar Vite 7) + Vue Router (hash) + Pinia, JavaScript, CSS propio en `src/style.css` (sin librería de UI).
- `src/lib/api.js`: cliente HTTP (token Bearer, `X-Salon-Id`). URL: `VITE_API_URL` (`.env`, `.env.production`, `.env.android`) o la elegida en el login ("Servidor").
- `src/router.js`: cada ruta declara `meta.permiso` (mismos nombres que `api/src/permisos.js`) y `meta.menu`/`meta.grupo`; el menú se arma solo.
- `src/stores/sesion.js`: usuario, salón, permisos (`s.puede()`), marca blanca (`--accent`, `--accent-soft`).
- Los cálculos de costos/márgenes los hace la API; el front no los duplica.
- Fechas: la API usa texto `'YYYY-MM-DD HH:MM:SS'` (hora de Argentina). En el front, hora **local** (`hoy()` de `lib/formato.js`), nunca `toISOString()`.
- Diálogos propios (`lib/dialogo.js`), toasts y errores (`lib/ui.js`: `intentar()`, `toast()`).
- **Modo demo** (`src/demo/`): API simulada en el navegador para `npm run demo` (un solo `dist-demo/index.html`). Debe responder con la misma
  forma que la API real: si una pantalla usa un endpoint nuevo, agregarlo en `src/demo/motor.js`. La dueña de los ejemplos se llama **Gaby**.
- Español rioplatense en toda la UI.

## Comandos
- `npm run dev` (:5173, con la API local en :3001) · `npm run build` (→ `dist/`, Vercel) · `npm run demo` (→ `dist-demo/index.html`)
- Android: `npm run android:apk` (APK debug contra Vercel) · `npm run android:local` (contra la API de la PC, `10.0.2.2`) · `npm run android:abrir`

## No hacer
- No commitear `.env*` con datos sensibles ni importar nada de fuera de esta carpeta.
- No usar `confirm/alert/prompt` nativos (usar `lib/dialogo.js`).
- Mantener la rama `android` igual a `main` (fast-forward) al publicar.
