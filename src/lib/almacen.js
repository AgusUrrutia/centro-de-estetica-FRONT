// localStorage seguro: algunos navegadores/visores (modo privado, páginas embebidas, WebViews) lo bloquean o tiran
// error al usarlo. En ese caso se guarda en memoria y la app sigue funcionando (sin recordar entre visitas).
const memoria = new Map();
let disponible = true;
try { const k = '__prueba__'; localStorage.setItem(k, '1'); localStorage.removeItem(k); } catch { disponible = false; }

export const almacen = {
  get(k) { try { return disponible ? localStorage.getItem(k) : memoria.get(k) ?? null; } catch { return memoria.get(k) ?? null; } },
  set(k, v) { try { if (disponible) localStorage.setItem(k, v); else memoria.set(k, String(v)); } catch { memoria.set(k, String(v)); } },
  del(k) { try { if (disponible) localStorage.removeItem(k); } catch { /* nada */ } memoria.delete(k); },
  claves() { try { return disponible ? Object.keys(localStorage) : [...memoria.keys()]; } catch { return [...memoria.keys()]; } },
};
