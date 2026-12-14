// Avisos (toast) y manejo de errores comunes a todas las pantallas.
import { reactive } from 'vue';

export const toastEstado = reactive({ texto: '', error: false, visible: false });
let timer;

export function toast(texto, error = false) {
  Object.assign(toastEstado, { texto, error, visible: true });
  clearTimeout(timer);
  timer = setTimeout(() => (toastEstado.visible = false), error ? 4500 : 2200);
}

/** Muestra el error de una llamada a la API como toast rojo. */
export const mostrarError = (e) => toast(e?.texto || e?.message || String(e), true);

/** Ejecuta fn mostrando el error si falla. Devuelve el resultado o undefined. */
export async function intentar(fn, ok) {
  try {
    const r = await fn();
    if (ok) toast(ok);
    return r;
  } catch (e) {
    mostrarError(e);
  }
}
