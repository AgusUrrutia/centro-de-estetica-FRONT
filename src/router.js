// Pantallas. meta.permiso = permiso de la API necesario (ver api/src/permisos.js); meta.grupo = sección del menú.
// El menú se arma solo con las rutas que tienen meta.menu y que el usuario puede ver.
import { createRouter, createWebHashHistory } from 'vue-router';
import { useSesion, comoDemo } from './stores/sesion';
import { MODO_DEMO } from './lib/api';

export const rutas = [
  ...(MODO_DEMO ? [{ path: '/demo', name: 'demo', component: () => import('./views/DemoPortada.vue'), meta: { publica: true } }] : []),
  { path: '/login', name: 'login', component: () => import('./views/Login.vue'), meta: { publica: true } },
  { path: '/cambiar-password', name: 'cambiar-password', component: () => import('./views/CambiarPassword.vue') },
  { path: '/salones', name: 'salones', component: () => import('./views/Salones.vue'), meta: { superadmin: true, sinSalon: true } },

  // Operación diaria (empleadas)
  { path: '/', name: 'inicio', component: () => import('./views/Inicio.vue'), meta: { menu: 'Inicio', grupo: 'op' } },
  { path: '/agenda', name: 'agenda', component: () => import('./views/Agenda.vue'), meta: { menu: 'Agenda', grupo: 'op', permiso: 'turnos.gestionar' } },
  { path: '/atencion', name: 'atencion', component: () => import('./views/RegistrarAtencion.vue'), meta: { menu: 'Registrar atención', grupo: 'op', permiso: 'atenciones.registrar' } },
  { path: '/material', name: 'material', component: () => import('./views/UsarMaterial.vue'), meta: { menu: 'Usé material', grupo: 'op', permiso: 'stock.consumir' } },
  { path: '/stock', name: 'stock', component: () => import('./views/Stock.vue'), meta: { menu: 'Stock', grupo: 'op', permiso: 'stock.ver' } },
  { path: '/atenciones', name: 'atenciones', component: () => import('./views/Atenciones.vue'), meta: { menu: 'Atenciones', grupo: 'op', permiso: 'atenciones.registrar' } },
  { path: '/clientes', name: 'clientes', component: () => import('./views/Clientes.vue'), meta: { menu: 'Clientes', grupo: 'op', permiso: 'clientes.gestionar' } },
  { path: '/compras', name: 'compras', component: () => import('./views/Compras.vue'), meta: { menu: 'Compras', grupo: 'op', permiso: 'compras.gestionar' } },

  // Administración (las pestañas del index.html original + usuarios y reportes)
  { path: '/tratamientos', name: 'tratamientos', component: () => import('./views/Tratamientos.vue'), meta: { menu: 'Tratamientos', grupo: 'admin', permiso: 'catalogo.editar' } },
  { path: '/precios', name: 'precios', component: () => import('./views/Precios.vue'), meta: { menu: 'Lista de precios', grupo: 'admin', permiso: 'costos.ver' } },
  { path: '/productos', name: 'productos', component: () => import('./views/Productos.vue'), meta: { menu: 'Productos', grupo: 'admin', permiso: 'catalogo.editar' } },
  { path: '/consumo', name: 'consumo', component: () => import('./views/Consumo.vue'), meta: { menu: 'Consumo', grupo: 'admin', permiso: 'reportes.ver' } },
  { path: '/gastos-fijos', name: 'gastos-fijos', component: () => import('./views/GastosFijos.vue'), meta: { menu: 'Gastos fijos', grupo: 'admin', permiso: 'gastos.gestionar' } },
  { path: '/reportes', name: 'reportes', component: () => import('./views/Reportes.vue'), meta: { menu: 'Reportes', grupo: 'admin', permiso: 'reportes.ver' } },
  { path: '/usuarios', name: 'usuarios', component: () => import('./views/Usuarios.vue'), meta: { menu: 'Usuarios', grupo: 'admin', permiso: 'usuarios.gestionar' } },
  { path: '/configuracion', name: 'configuracion', component: () => import('./views/Configuracion.vue'), meta: { menu: 'Configuración', grupo: 'admin', permiso: 'salon.editar' } },

  { path: '/:pathMatch(.*)*', redirect: '/' },
];

// Hash history: funciona en cualquier hosting estático y dentro de Capacitor sin configurar el servidor
const router = createRouter({ history: createWebHashHistory(), routes: rutas, scrollBehavior: () => ({ top: 0 }) });

router.beforeEach(async (to) => {
  const s = useSesion();
  // Demo: sin sesión se ve la portada (elegir vista). Dentro de un iframe de la portada nunca se muestra la portada.
  if (MODO_DEMO && !comoDemo && !s.logueado) return to.name === 'demo' ? true : { name: 'demo' };
  if (to.name === 'demo') return comoDemo ? { name: 'inicio' } : true;
  if (to.meta.publica) return s.logueado && to.name === 'login' ? { name: 'inicio' } : true;
  if (!s.logueado) return { name: 'login', query: to.fullPath !== '/' ? { r: to.fullPath } : {} };
  if (!s.usuario) {
    try { await s.cargar(); } catch { return { name: 'login' }; }
  }
  if (s.usuario.debe_cambiar_pass && to.name !== 'cambiar-password') return { name: 'cambiar-password' };
  if (to.meta.superadmin && !s.esSuperadmin) return { name: 'inicio' };
  // El superadmin necesita elegir un salón para operar
  if (s.esSuperadmin && !s.salon && !to.meta.sinSalon && to.name !== 'cambiar-password') return { name: 'salones' };
  if (to.meta.permiso && !s.puede(to.meta.permiso)) return { name: 'inicio' };
  return true;
});

export default router;
