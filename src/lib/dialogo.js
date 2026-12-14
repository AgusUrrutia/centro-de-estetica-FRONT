// Diálogos propios (reemplazan confirm/prompt/alert del navegador, que muchos visores y WebViews bloquean).
// Uso:  if (!(await confirmar('¿Eliminar?', { peligro: true }))) return;
//       const nombre = await pedirTexto('Nuevo tratamiento', 'Nombre');            // null si cancela
//       const d = await pedir('Producto nuevo', [{ nombre: 'costo', label: 'Costo $', tipo: 'number', valor: 0 }]);
import { reactive } from 'vue';

export const dialogo = reactive({ abierto: false, titulo: '', texto: '', campos: [], ok: 'Aceptar', cancelar: 'Cancelar', peligro: false, resolver: null });

function abrir(op) {
  if (dialogo.resolver) dialogo.resolver(null);
  return new Promise((resolve) => Object.assign(dialogo, { texto: '', campos: [], ok: 'Aceptar', cancelar: 'Cancelar', peligro: false, ...op, abierto: true, resolver: resolve }));
}
export function cerrarDialogo(valor) {
  const r = dialogo.resolver;
  Object.assign(dialogo, { abierto: false, resolver: null });
  r?.(valor);
}

export const confirmar = (texto, op = {}) => abrir({ titulo: op.titulo || 'Confirmar', texto, ...op }).then((v) => v === true);
export const avisar = (texto, titulo = 'Aviso') => abrir({ titulo, texto, cancelar: null }).then(() => undefined);
/** campos: [{ nombre, label, tipo?: 'text'|'number'|'password', valor?, placeholder?, opciones?: [valores] }] → objeto o null */
export const pedir = (titulo, campos, op = {}) => abrir({ titulo, campos: campos.map((c) => ({ tipo: 'text', valor: '', ...c })), ...op });
export const pedirTexto = (titulo, label, valor = '', op = {}) => pedir(titulo, [{ nombre: 'v', label, valor, ...op }]).then((r) => (r ? String(r.v ?? '').trim() || null : null));
