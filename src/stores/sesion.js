// Sesión: token, usuario, salón (marca + parámetros de cálculo) y permisos que devuelve la API.
import { defineStore } from 'pinia';
import { api, configurarApi, MODO_DEMO } from '../lib/api';
import { almacen } from '../lib/almacen';

// En la demo, cada vista de la portada (iframe name="como-gaby" / "como-empleada", o ?como=gaby) tiene su propia
// sesión, para poder verlas lado a lado. Sin "como" (celular / pestaña única) se usa la sesión normal.
const deNombre = /^como-(\w+)$/.exec(window.name || '')?.[1];
export const comoDemo = MODO_DEMO ? deNombre || new URLSearchParams(location.search).get('como') : null;
export const USUARIOS_DEMO = { gaby: 'gaby@demo.local', empleada: 'camila@demo.local' };
const CLAVE_TOKEN = comoDemo ? `estetica-token-demo-${comoDemo}` : 'estetica-token';
const CLAVE_SALON = 'estetica-salon'; // solo superadmin: salón con el que opera

export const useSesion = defineStore('sesion', {
  state: () => ({
    token: almacen.get(CLAVE_TOKEN),
    usuario: null,
    salon: null,
    permisos: [],
    salonElegido: Number(almacen.get(CLAVE_SALON)) || null,
  }),
  getters: {
    logueado: (s) => !!s.token,
    esSuperadmin: (s) => s.usuario?.rol === 'superadmin',
    /** Semanas por mes según los parámetros del salón (S.config del index.html original). */
    semanasMes: (s) => (s.salon?.dias_semana > 0 ? s.salon.dias_mes / s.salon.dias_semana : 4),
    margenObjetivo: (s) => Number(s.salon?.margen_objetivo) || 0,
  },
  actions: {
    puede(permiso) {
      return this.permisos.includes(permiso);
    },
    async login(email, password) {
      const r = await api('POST', '/auth/login', { email, password, dispositivo: navigator.userAgent.slice(0, 150) });
      this.token = r.token;
      almacen.set(CLAVE_TOKEN, r.token);
      this.aplicar(r);
      if (this.esSuperadmin && this.salonElegido) await this.cargar();
    },
    /** Recarga usuario/salón/permisos (al abrir la app o tras cambiar de salón). */
    async cargar() {
      this.aplicar(await api('GET', '/auth/me'));
    },
    aplicar({ usuario, salon, permisos }) {
      this.usuario = usuario;
      this.salon = salon;
      this.permisos = permisos;
      aplicarMarca(salon);
    },
    actualizarSalon(salon) {
      this.salon = { ...this.salon, ...salon };
      aplicarMarca(this.salon);
    },
    async elegirSalon(id) {
      this.salonElegido = id || null;
      if (id) almacen.set(CLAVE_SALON, id);
      else almacen.del(CLAVE_SALON);
      await this.cargar();
    },
    async logout() {
      try { await api('POST', '/auth/logout'); } catch { /* token ya inválido: igual limpiamos */ }
      this.limpiar();
    },
    limpiar() {
      this.token = null;
      this.usuario = null;
      this.salon = null;
      this.permisos = [];
      almacen.del(CLAVE_TOKEN);
      aplicarMarca(null);
    },
  },
});

/** Marca blanca: colores y nombre del salón en las variables CSS y el título. */
function aplicarMarca(salon) {
  const st = document.documentElement.style;
  if (salon?.color_primario) st.setProperty('--accent', salon.color_primario); else st.removeProperty('--accent');
  if (salon?.color_suave) st.setProperty('--accent-soft', salon.color_suave); else st.removeProperty('--accent-soft');
  document.title = salon?.nombre || 'Centro de Estética';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', salon?.color_primario || '#b4517a');
}

/** Conecta el cliente HTTP con la sesión. Se llama una vez en main.js. */
export function conectarSesionConApi(router) {
  const s = useSesion();
  configurarApi({
    token: () => s.token,
    salonId: () => (s.usuario?.rol === 'superadmin' ? s.salonElegido : null),
    onNoAutorizado: () => {
      s.limpiar();
      if (router.currentRoute.value.name !== 'login') router.push({ name: 'login' });
    },
  });
}
