# estetica-web

Front de App Estética: **Vue 3 + Vite 6 + Vue Router + Pinia**, JavaScript, sin librería de componentes
(el CSS es el del index.html original, en `src/style.css`). Es un proyecto **independiente**: se despliega como
sitio estático y consume la API (repo `centro-de-estetica-BACK`) por HTTP. Es también la base de la futura app Android (Capacitor).

## Uso
```bash
cd web
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:3001/api
npm run dev              # http://localhost:5173 (con la API corriendo: npm run dev en el back)
npm run build            # genera dist/ (estático, rutas relativas)
```
Usuarios demo (contraseña `Demo1234`): `dueno@demo.local`, `empleada@demo.local`, `admin@estetica.local` (superadmin).

## Estructura
- `src/lib/api.js`: cliente HTTP. Token Bearer + `X-Salon-Id` (superadmin). La URL de la API sale de `VITE_API_URL`
  y se puede pisar en runtime desde el login ("Servidor"), guardada en `localStorage` (útil en el celular).
- `src/stores/sesion.js`: usuario, salón, permisos (`s.puede('permiso')`) y **marca blanca**: aplica
  `color_primario`/`color_suave` del salón a `--accent`/`--accent-soft` y el nombre al título.
- `src/router.js`: rutas con `meta.permiso` (mismos nombres que `api/src/permisos.js`) y `meta.menu`/`meta.grupo`;
  el menú se arma solo con lo que el usuario puede ver. Hash history (funciona en cualquier hosting estático y en Capacitor).
- `src/lib/formato.js`: `fmt`, `num`, fechas, medios de pago (mismos formatos que el original).
- `src/lib/ui.js`: `toast`, `intentar(fn, mensajeOk)` (muestra el error de la API si falla).
- `src/views/`:
  - **`Agenda`** (FullCalendar 6, MIT): día / semana / mes / lista; tocar o arrastrar sobre un horario = turno nuevo,
    tocar un turno = editarlo, arrastrar = moverlo, estirar = cambiar duración. Filtro por profesional (color de cada una),
    atenciones sueltas en verde, estados (reservado rayado, atendido tenue, cancelado gris). Desde un turno: "Registrar atención"
    (`/atencion?turno=ID` precarga tratamiento, clienta y profesional y lo deja "atendido") y link de WhatsApp a la clienta.
    `components/ConexionGoogle.vue`: conectar el Google de cada usuario. Web: guarda un nonce en `sessionStorage`, va a Google,
    la API vuelve a `#/agenda?google_code&google_state` y la Agenda lo completa con `POST /google/completar`. Android: abre el
    navegador (la API exige que sea la cuenta del mail registrado) y al volver a la app refresca el estado.
    La sincronización con Google Calendar y los recordatorios por Gmail los hace la API.
  - Operación (celular primero): `Inicio` (incluye turnos de hoy), `RegistrarAtencion` (receta precargada, stepper de cantidades, cliente, cobro),
    `UsarMaterial` (consumo suelto / merma), `Stock` (alcance, movimientos, ajuste), `Atenciones` (historial, anular),
    `Clientes`, `Compras`.
  - Administración (las pestañas del index.html original): `Tratamientos`, `Precios`, `Productos`, `Consumo`,
    `GastosFijos` (+ gastos pagados), `Reportes`, `Usuarios` (ABM), `Configuracion` (parámetros, marca, exportar Excel).
  - `Login`, `CambiarPassword` (forzado en el primer ingreso), `Salones` (superadmin).

## Convenciones
- Los cálculos de costos/márgenes los hace la API (`calculo` en cada tratamiento); el front no los duplica.
- Edición inline como el original: cada `change` hace un PUT del campo y recarga la lista.
- Diálogos propios (`lib/dialogo.js` + `components/Dialogo.vue`: `confirmar`, `avisar`, `pedir`) en lugar de `prompt`/`confirm` nativos.
- Fechas: la API usa texto `'YYYY-MM-DD HH:MM:SS'` en hora de Argentina; en el front se arman con hora **local** (`hoy()` de
  `lib/formato.js`, nunca `toISOString()` que es UTC).
- Modo demo (`src/demo/`): la API simulada en el navegador debe responder con la misma forma que la real; si se agrega
  un endpoint usado por una pantalla, agregarlo también en `src/demo/motor.js`.

## Despliegue
`npm run build` y subir `dist/` a cualquier hosting estático (o un subdirectorio: `base: './'`).
Configurar `VITE_API_URL` con la URL pública de la API **antes** del build, y agregar el origen del front a `CORS_ORIGINS` de la API.

## Demo (index.html único, sin servidor)
`npm run demo` genera **`dist-demo/index.html`**: la misma app con datos de ejemplo, que se abre con doble clic (sin API,
sin XAMPP, sin internet). La portada muestra las dos vistas lado a lado: Gaby (dueña) en la PC y Camila (empleada) en el celular.
- `VITE_DEMO=1` (`.env.demo`): `src/lib/api.js` deriva las llamadas a `src/demo/motor.js`, una "API" en el navegador con
  las mismas rutas, reglas y respuestas que `api/` (copia de `permisos.js` y de `services/costos.js` en `src/demo/calc.js`).
  En el build normal ese código no se incluye.
- `src/demo/datos.js` simula el salón desde el 1° del mes anterior hasta hoy (atenciones, clientas, compras, mermas,
  gastos fijos pagados, stock coherente). Usuarios: Gaby (dueña), Sol (encargada), Camila y Valentina (empleadas), Martina (baja).
- Los datos se guardan en `localStorage` del navegador; se regeneran solos cada día si nadie cargó nada, o con "Reiniciar datos".
- Portada: en pantallas ≥ 1100px muestra las dos vistas en iframes (`name="como-gaby"` / `"como-empleada"`, cada uno con su
  sesión); en el celular ofrece elegir con quién entrar en la misma pestaña ("← cambiar vista" vuelve). `?como=gaby` también
  abre una vista sola. `npm run dev:demo` para desarrollar la demo.
- **Un .html mandado por WhatsApp no se abre en el celular**: hay que publicarlo en una URL (página de claude.ai, Netlify Drop,
  GitHub Pages…). Por eso la app no usa `alert/confirm/prompt` (diálogos propios en `src/lib/dialogo.js`) y el
  `localStorage` pasa por `src/lib/almacen.js` (si el navegador lo bloquea, guarda en memoria).
- Si cambian reglas de la API, actualizar `src/demo/motor.js` para que la demo no quede desfasada.

## Publicación web (Vercel)
`npm run build` usa `.env.production` → API publicada (`https://centro-de-estetica-back.vercel.app/api`); `npm run dev` usa `.env` (API local).
En Vercel: importar el repo `centro-de-estetica-FRONT` (Framework: Vite; `vercel.json` ya define build y salida `dist/`).
La dirección que dé Vercel hay que agregarla a `CORS_ORIGINS` del proyecto de la API (y redeployar la API).

## App Android (Capacitor 7)
Capacitor empaqueta el mismo build web (`dist/`) en una app nativa; el proyecto Android vive en `android/` (se versiona).
Se usa **Capacitor 7** porque el 8+ pide Node 22/24 (acá hay Node 20.11). Requiere JDK 21 y Android SDK 35.
```bash
npm run android:apk          # APK con la API de Vercel → android/app/build/outputs/apk/debug/app-debug.apk
npm run android:run          # lo instala y abre en el emulador Pixel_6_API_34 (otro: npm run android:run -- Medium_Phone_API_35)
npm run android:local        # versión de PRUEBA contra la API de la PC (http://10.0.2.2:3001, .env.android, CAP_DEV=1)
npm run android:abrir        # abre el proyecto en Android Studio
```
- La app hace los pedidos desde el origen `https://localhost`: tiene que estar en `CORS_ORIGINS` de la API (ya lo está).
- HTTP sin cifrar (cleartext / mixed content) solo se habilita en `android:local` (`capacitor.config.ts` mira `CAP_DEV`).
- Para publicar en Play Store falta: APK/AAB **firmado** (release), ícono y nombre definitivos.
