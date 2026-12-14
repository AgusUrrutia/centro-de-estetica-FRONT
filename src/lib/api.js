// Cliente HTTP de la API. Toda llamada pasa por acá: agrega el token y, para el superadmin, el salón elegido.
// La URL base sale de VITE_API_URL (archivo .env); en la app Android se puede pisar en runtime con
// localStorage['estetica-api-url'] (pantalla de login → "Servidor").
import { almacen } from './almacen';

const CLAVE_URL = 'estetica-api-url';
export const urlPorDefecto = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
export const urlApi = () => almacen.get(CLAVE_URL) || urlPorDefecto;
export function setUrlApi(url) {
  if (url && url !== urlPorDefecto) almacen.set(CLAVE_URL, url.replace(/\/+$/, ''));
  else almacen.del(CLAVE_URL);
}

export class ApiError extends Error {
  constructor(message, status, detalle) {
    super(message);
    this.status = status;
    this.detalle = detalle;
  }
  /** Mensaje para mostrar, con el detalle de validación si lo hay. */
  get texto() {
    if (Array.isArray(this.detalle) && this.detalle.length) {
      return `${this.message}: ${this.detalle.map((d) => (d.campo ? `${d.campo} → ${d.mensaje}` : d.mensaje)).join(' · ')}`;
    }
    return this.message;
  }
}

// Los setea stores/sesion.js (evita imports circulares)
const ctx = { token: () => null, salonId: () => null, onNoAutorizado: () => {} };
export const configurarApi = (c) => Object.assign(ctx, c);

export const MODO_DEMO = import.meta.env.VITE_DEMO === '1';

export async function api(method, path, body) {
  // Modo demo: la "API" corre en el navegador (src/demo/motor.js). En el build normal este bloque desaparece.
  if (MODO_DEMO) {
    const { apiDemo } = await import('../demo/motor.js');
    const { status, data } = await apiDemo(method, path, body, ctx.token());
    if (status >= 400) {
      if (status === 401 && ctx.token()) ctx.onNoAutorizado();
      throw new ApiError(data?.error || `Error ${status}`, status, data?.detalle);
    }
    return data;
  }

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = ctx.token();
  if (token) headers.Authorization = `Bearer ${token}`;
  const salon = ctx.salonId();
  if (salon) headers['X-Salon-Id'] = String(salon);

  let res;
  try {
    res = await fetch(urlApi() + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(`No se pudo conectar con el servidor (${urlApi()})`, 0);
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) ctx.onNoAutorizado();
    throw new ApiError(data?.error || `Error ${res.status}`, res.status, data?.detalle);
  }
  return data;
}

/** Arma ?a=1&b=2 ignorando vacíos. */
export const qs = (o) => {
  const p = Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return p.length ? '?' + new URLSearchParams(p).toString() : '';
};

export const get = (p) => api('GET', p);
export const post = (p, b = {}) => api('POST', p, b);
export const put = (p, b) => api('PUT', p, b);
export const del = (p) => api('DELETE', p);
