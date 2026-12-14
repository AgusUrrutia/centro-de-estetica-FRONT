// Formatos (mismos que el index.html original)
export const fmt = (n) => '$ ' + Math.round(n || 0).toLocaleString('es-AR');
export const num = (n, d = 1) => (+n || 0).toLocaleString('es-AR', { maximumFractionDigits: d });
export const pct = (n) => (isFinite(n) ? Math.round(n) : 0) + '%';
export const singular = (m) => ({ usos: 'uso', porciones: 'porción', unidades: 'unidad', tips: 'tip', hojas: 'hoja' })[m] || m;
export const MEDIDAS = ['usos', 'porciones', 'ml', 'g', 'unidades', 'tips', 'hojas', 'cm'];
export const MEDIOS_PAGO = [
  ['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['debito', 'Débito'],
  ['credito', 'Crédito'], ['mercadopago', 'Mercado Pago'], ['otro', 'Otro'],
];
export const medioPago = (m) => Object.fromEntries(MEDIOS_PAGO)[m] || m || '—';
export const ROLES = { superadmin: 'Superadmin', dueno: 'Dueño/a', encargado: 'Encargado/a', empleado: 'Empleado/a' };

/** Clase de pill para un margen, según el margen objetivo. */
export const claseMargen = (m, objetivo) => (m == null ? 'muted' : m < 0 ? 'bad' : m < objetivo ? 'warn' : 'ok');

/** Fecha local YYYY-MM-DD (no UTC). */
export const hoy = (d = new Date()) => {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};
export const haceDias = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return hoy(d); };
export const primeroDeMes = () => hoy().slice(0, 8) + '01';
/** 'YYYY-MM-DD HH:MM:SS' → '10/12 14:30' */
export const fechaCorta = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)} ${s.slice(11, 16)}` : '');
export const fechaLarga = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}${s.length > 10 ? ' ' + s.slice(11, 16) : ''}` : '');

/** Agrupa una lista por categoría manteniendo el orden de aparición. */
export function porCategoria(lista, campo = 'categoria') {
  const m = new Map();
  for (const x of lista) {
    const c = x[campo] || 'Sin categoría';
    if (!m.has(c)) m.set(c, []);
    m.get(c).push(x);
  }
  return [...m];
}
