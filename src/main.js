import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import { conectarSesionConApi, useSesion, comoDemo, USUARIOS_DEMO } from './stores/sesion';
import { MODO_DEMO } from './lib/api';
import './style.css';


const app = createApp(App);
app.use(createPinia());
conectarSesionConApi(router);

(async () => {
  // Demo dentro de la portada (como = gaby | empleada): entra directo con esa persona
  if (MODO_DEMO && comoDemo) {
    const s = useSesion();
    if (!s.token && USUARIOS_DEMO[comoDemo]) await s.login(USUARIOS_DEMO[comoDemo], '').catch(() => {});
  }
  app.use(router);
  app.mount('#app');
})();
