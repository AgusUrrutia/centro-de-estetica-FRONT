// "API" en el navegador para el MODO DEMO (index.html único, sin servidor). Responde las mismas rutas y con la
// misma forma que api/ (mismas reglas: stock por movimientos, snapshots, permisos, ocultar costos), sobre datos
// guardados en localStorage. Solo se incluye en el build de demo (VITE_DEMO=1).
import { almacen } from '../lib/almacen';
import { crearCalc, r2 } from './calc';
import { generarDatos, VERSION_DEMO } from './datos';

const CLAVE = 'estetica-demo-v1';

// Copia de api/src/permisos.js (provisorio)
const TODOS = ['dueno', 'encargado', 'empleado'], GESTION = ['dueno', 'encargado'];
const PERMISOS = {
  'salon.editar': ['dueno'], 'usuarios.gestionar': ['dueno'], 'catalogo.ver': TODOS, 'catalogo.editar': GESTION, 'costos.ver': GESTION,
  'gastos.gestionar': GESTION, 'compras.gestionar': GESTION, 'stock.ver': TODOS, 'stock.consumir': TODOS, 'stock.ajustar': GESTION,
  'atenciones.registrar': TODOS, 'atenciones.ver_todas': GESTION, 'atenciones.anular': GESTION, 'clientes.gestionar': TODOS,
  'turnos.gestionar': TODOS, 'agenda.configurar': GESTION, 'reportes.ver': GESTION,
};
const puede = (u, p) => u?.rol === 'superadmin' || (PERMISOS[p] || []).includes(u?.rol);
const permisosDe = (u) => Object.keys(PERMISOS).filter((p) => puede(u, p));

class ErrorDemo extends Error { constructor(status, message) { super(message); this.status = status; } }
const err = (s, m) => { throw new ErrorDemo(s, m); };

let D;
const leer = () => {
  try { D = JSON.parse(almacen.get(CLAVE)); } catch { D = null; }
  // Si la demo es de otro día y nadie cargó nada, se regenera para que "hoy" siempre tenga movimiento
  if (!D || D.version !== VERSION_DEMO || (D.generado !== hoy() && !D.modificado)) { D = generarDatos(); D.generado = hoy(); escribir(); }
};
const escribir = () => { try { almacen.set(CLAVE, JSON.stringify(D)); } catch { /* sin espacio: queda en memoria */ } };
export function reiniciarDemo() { almacen.del(CLAVE); }

const z = (n) => String(n).padStart(2, '0');
const ahora = () => { const d = new Date(); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
const hoy = () => ahora().slice(0, 10);
const nuevoId = (t) => (D.seq[t] = (D.seq[t] || 0) + 1);
const enRango = (f, q) => (!q.desde || f.slice(0, 10) >= q.desde) && (!q.hasta || f.slice(0, 10) <= q.hasta);
const lim = (q, l) => { const n = Math.min(Number(q.limit) || 200, 1000), o = Number(q.offset) || 0; return l.slice(o, o + n); };
const nombreDe = (x) => (x ? [x.nombre, x.apellido].filter(Boolean).join(' ') : null);
const catNombre = (id) => D.categorias.find((c) => c.id === id)?.nombre ?? null;
const sinUndef = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const vacioNull = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' ? null : v]));
const buscar = (lista, id, que) => lista.find((x) => x.id === Number(id)) || err(404, `${que} no encontrado`);

// ---------- Stock ----------
function moverStock(C, m) {
  const p = C.prod(m.producto_id) || err(404, 'Producto no encontrado');
  const contenido = p.contenido > 0 ? p.contenido : 1;
  const envases = m.envases != null ? Number(m.envases) : Number(m.cantidad) / contenido;
  if (!envases) err(400, 'La cantidad debe ser distinta de cero');
  const anterior = p.stock;
  p.stock = Math.round((p.stock + envases) * 10000) / 10000;
  D.movimientos.push({ id: nuevoId('movimientos'), salon_id: 1, producto_id: p.id, usuario_id: m.usuario_id, tipo: m.tipo,
    cantidad: r2(envases * contenido, 3), envases: r2(envases, 4), stock_resultante: p.stock, costo_unitario: r2(m.costo_unitario ?? C.cu(p), 4),
    atencion_id: m.atencion_id ?? null, compra_id: m.compra_id ?? null, motivo: m.motivo ?? null, fecha: ahora() });
  return { producto_id: p.id, nombre: p.nombre, stock_anterior: anterior, stock: p.stock, envases, cantidad: envases * contenido };
}

// ---------- Armado de respuestas (igual que la API) ----------
function armarProducto(C, p, consumo, ver) {
  const sem = consumo.get(p.id) || 0;
  const o = { ...p, categoria: catNombre(p.categoria_id), costo_unidad: r2(C.cu(p), 4), stock_unidades: r2(p.stock * p.contenido, 3),
    bajo_minimo: p.stock <= p.stock_minimo, consumo_semanal: r2(sem, 3), semanas_alcanza: sem > 0 ? r2((p.stock * p.contenido) / sem, 1) : null,
    usado_en: D.tratamientos.filter((t) => t.activo && t.items.some((i) => i.producto_id === p.id)).length };
  if (!ver) { delete o.costo; delete o.costo_unidad; }
  return o;
}
function armarTrat(C, t, ver) {
  const o = { id: t.id, codigo: t.codigo, categoria_id: t.categoria_id, categoria: catNombre(t.categoria_id), nombre: t.nombre, tipo: t.tipo,
    precio: t.precio, por_semana: t.por_semana, duracion_min: t.duracion_min, activo: t.activo, orden: t.orden, items: t.items, incluye: t.incluye };
  if (ver) {
    o.extra = t.extra;
    o.calculo = C.calc(t);
    if (t.tipo === 'combo') {
      const sep = t.incluye.reduce((a, id) => a + (Number(C.trat(id)?.precio) || 0), 0);
      o.precio_por_separado = sep;
      o.descuento_combo_pct = sep && t.precio ? r2((1 - t.precio / sep) * 100, 1) : null;
    }
  }
  return o;
}
function armarAtencion(a, u, conProductos) {
  const { productos, ...o } = a;
  o.tratamiento = D.tratamientos.find((t) => t.id === a.tratamiento_id)?.nombre;
  o.empleado = nombreDe(D.usuarios.find((x) => x.id === a.usuario_id));
  o.cliente = nombreDe(D.clientes.find((c) => c.id === a.cliente_id));
  const ver = puede(u, 'costos.ver');
  if (!ver) delete o.costo_insumos;
  if (conProductos) {
    o.productos = productos.map((l) => {
      const p = D.productos.find((x) => x.id === l.producto_id);
      const f = { producto_id: l.producto_id, nombre: p?.nombre, medida: p?.medida, cantidad: l.cantidad };
      if (ver) f.costo_unitario = l.costo_unitario;
      return f;
    });
  }
  return o;
}
const ordenFecha = (a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.id - a.id);

// ---------- Rutas ----------
const R = [];
const ruta = (metodo, patron, permiso, fn) => R.push({ metodo, re: new RegExp('^' + patron.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), permiso, fn });

// Auth
ruta('POST', '/auth/login', null, ({ body }) => {
  const u = D.usuarios.find((x) => x.email === String(body.email || '').trim().toLowerCase() && x.activo);
  if (!u) err(401, 'Email o contraseña incorrectos');
  u.ultimo_acceso = ahora();
  return { token: `demo-${u.id}`, expira_en: '2099-01-01 00:00:00', usuario: { ...u }, salon: D.salon, permisos: permisosDe(u) };
});
ruta('GET', '/auth/me', 'token', ({ u }) => ({ usuario: { ...u }, salon: D.salon, permisos: permisosDe(u) }));
ruta('POST', '/auth/logout', 'token', () => ({ ok: true }));
ruta('POST', '/auth/cambiar-password', 'token', ({ u, body }) => {
  if (String(body.nueva || '').length < 8) err(400, 'Datos inválidos: nueva → Mínimo 8 caracteres');
  u.debe_cambiar_pass = 0;
  return { ok: true };
});

// Salón
ruta('GET', '/salon', 'token', () => D.salon);
ruta('PUT', '/salon', 'salon.editar', ({ body }) => Object.assign(D.salon, sinUndef(vacioNull(body))));

// Usuarios
const sinPass = (u) => ({ ...u });
ruta('GET', '/usuarios', 'usuarios.gestionar', ({ q }) => D.usuarios
  .filter((u) => (q.activos === undefined || u.activo === (q.activos === '0' ? 0 : 1)) && (!q.rol || u.rol === q.rol))
  .sort((a, b) => b.activo - a.activo || a.nombre.localeCompare(b.nombre)).map(sinPass));
ruta('GET', '/usuarios/:id', 'usuarios.gestionar', ({ p }) => sinPass(buscar(D.usuarios, p.id, 'Usuario')));
ruta('POST', '/usuarios', 'usuarios.gestionar', ({ body }) => {
  const email = String(body.email || '').trim().toLowerCase();
  if (!body.nombre || !email) err(400, 'Datos inválidos: nombre y email son obligatorios');
  if (String(body.password || '').length < 8) err(400, 'Datos inválidos: password → Mínimo 8 caracteres');
  if (D.usuarios.some((x) => x.email === email)) err(409, 'Ya existe un registro con esos datos');
  const { password, ...d } = vacioNull(body);
  const u = { id: nuevoId('usuarios'), salon_id: 1, apellido: null, telefono: null, dni: null, color_agenda: null, rol: 'empleado', ...d, email,
    comision_pct: Number(d.comision_pct) || 0, activo: 1, debe_cambiar_pass: 1, ultimo_acceso: null, creado_en: ahora(), actualizado_en: ahora() };
  D.usuarios.push(u);
  return sinPass(u);
});
ruta('PUT', '/usuarios/:id', 'usuarios.gestionar', ({ p, body, u: yo }) => {
  const u = buscar(D.usuarios, p.id, 'Usuario');
  if (u.id === yo.id && (body.activo === 0 || (body.rol && body.rol !== u.rol))) err(400, 'No podés desactivarte ni cambiarte el rol a vos mismo');
  const { password, ...d } = vacioNull(body);
  Object.assign(u, sinUndef(d), { actualizado_en: ahora() });
  return sinPass(u);
});
ruta('POST', '/usuarios/:id/password', 'usuarios.gestionar', ({ p }) => { buscar(D.usuarios, p.id, 'Usuario').debe_cambiar_pass = 1; return { ok: true }; });
ruta('DELETE', '/usuarios/:id', 'usuarios.gestionar', ({ p, u: yo }) => {
  if (Number(p.id) === yo.id) err(400, 'No podés darte de baja a vos mismo');
  buscar(D.usuarios, p.id, 'Usuario').activo = 0;
  return { ok: true };
});

// Categorías
ruta('GET', '/categorias', 'catalogo.ver', () => [...D.categorias].sort((a, b) => a.orden - b.orden));
ruta('POST', '/categorias', 'catalogo.editar', ({ body }) => {
  if (!body.nombre) err(400, 'Datos inválidos: nombre requerido');
  if (D.categorias.some((c) => c.nombre === body.nombre)) err(409, 'Ya existe un registro con esos datos');
  const c = { id: nuevoId('categorias'), salon_id: 1, nombre: body.nombre, orden: D.categorias.length + 1, activo: 1 };
  D.categorias.push(c);
  return c;
});

// Productos
ruta('GET', '/productos', 'catalogo.ver', ({ C, u, q }) => {
  const consumo = C.consumoSemanal(), t = String(q.q || '').toLowerCase();
  const orden = (p) => D.categorias.find((c) => c.id === p.categoria_id)?.orden ?? 999;
  return D.productos.filter((p) => (q.activos === '0' || p.activo) && (!q.categoria_id || p.categoria_id === Number(q.categoria_id)) &&
    (!t || `${p.nombre} ${catNombre(p.categoria_id)}`.toLowerCase().includes(t)))
    .sort((a, b) => orden(a) - orden(b) || a.id - b.id).map((p) => armarProducto(C, p, consumo, puede(u, 'costos.ver')));
});
ruta('GET', '/productos/:id', 'catalogo.ver', ({ C, u, p }) => armarProducto(C, buscar(D.productos, p.id, 'Producto'), C.consumoSemanal(), puede(u, 'costos.ver')));
ruta('POST', '/productos', 'catalogo.editar', ({ C, u, body }) => {
  if (!body.nombre) err(400, 'Datos inválidos: nombre requerido');
  const { stock, ...d } = vacioNull(body);
  const p = { id: nuevoId('productos'), salon_id: 1, categoria_id: null, codigo: null, presentacion: 'Unidad', contenido: 1, medida: 'usos', costo: 0,
    stock_minimo: 0, observaciones: null, ...sinUndef(d), stock: 0, activo: 1, creado_en: ahora(), actualizado_en: ahora() };
  ['contenido', 'costo', 'stock_minimo'].forEach((k) => (p[k] = Number(p[k]) || 0));
  if (!p.contenido) p.contenido = 1;
  D.productos.push(p);
  if (Number(stock) > 0) moverStock(C, { producto_id: p.id, tipo: 'inicial', envases: Number(stock), usuario_id: u.id, motivo: 'Alta de producto' });
  return armarProducto(C, p, C.consumoSemanal(), true);
});
ruta('PUT', '/productos/:id', 'catalogo.editar', ({ C, p: prm, body }) => {
  if ('stock' in body) err(400, 'El stock se modifica con /stock/ajuste, /stock/consumo o /compras');
  const p = buscar(D.productos, prm.id, 'Producto');
  Object.assign(p, sinUndef(vacioNull(body)), { actualizado_en: ahora() });
  if (body.activo === 0) D.tratamientos.forEach((t) => (t.items = t.items.filter((i) => i.producto_id !== p.id)));
  return armarProducto(C, p, C.consumoSemanal(), true);
});
ruta('DELETE', '/productos/:id', 'catalogo.editar', ({ p: prm }) => {
  const p = buscar(D.productos, prm.id, 'Producto');
  p.activo = 0;
  D.tratamientos.forEach((t) => (t.items = t.items.filter((i) => i.producto_id !== p.id)));
  return { ok: true };
});
ruta('POST', '/productos/ajustar-costos', 'catalogo.editar', ({ body }) => {
  const f = 1 + (Number(body.porcentaje) || 0) / 100;
  const l = D.productos.filter((p) => p.activo);
  l.forEach((p) => (p.costo = Math.round(p.costo * f)));
  return { ok: true, actualizados: l.length };
});

// Tratamientos
function validarRelaciones(t, tipo, items, incluye) {
  if (items?.some((i) => !D.productos.find((p) => p.id === Number(i.producto_id) && p.activo))) err(400, 'Algún producto de la receta no existe o está dado de baja');
  if (incluye?.length) {
    if (tipo !== 'combo') err(400, 'Solo los combos incluyen otros tratamientos');
    if (t && incluye.includes(t.id)) err(400, 'Un combo no puede incluirse a sí mismo');
    if (incluye.some((id) => !D.tratamientos.find((x) => x.id === Number(id) && x.activo && x.tipo === 'individual'))) err(400, 'Los combos solo pueden incluir tratamientos individuales activos del salón');
  }
}
ruta('GET', '/tratamientos', 'catalogo.ver', ({ C, u, q }) => {
  const t = String(q.q || '').toLowerCase();
  const orden = (x) => D.categorias.find((c) => c.id === x.categoria_id)?.orden ?? 999;
  return D.tratamientos.filter((x) => (q.activos === '0' || x.activo) && (!q.tipo || x.tipo === q.tipo) &&
    (!t || `${x.nombre} ${catNombre(x.categoria_id)}`.toLowerCase().includes(t)))
    .sort((a, b) => orden(a) - orden(b) || a.orden - b.orden).map((x) => armarTrat(C, x, puede(u, 'costos.ver')));
});
ruta('GET', '/tratamientos/:id', 'catalogo.ver', ({ C, u, p }) => armarTrat(C, buscar(D.tratamientos, p.id, 'Tratamiento'), puede(u, 'costos.ver')));
ruta('GET', '/tratamientos/:id/receta', 'atenciones.registrar', ({ C, u, p }) => {
  const t = buscar(D.tratamientos, p.id, 'Tratamiento'), ver = puede(u, 'costos.ver');
  return [...C.usoDe(t)].map(([pid, cantidad]) => {
    const pr = C.prod(pid);
    const f = { producto_id: pid, nombre: pr.nombre, medida: pr.medida, presentacion: pr.presentacion, cantidad, stock: pr.stock };
    if (ver) { f.costo_unidad = r2(C.cu(pr), 4); f.costo = r2(cantidad * C.cu(pr)); }
    return f;
  });
});
ruta('POST', '/tratamientos', 'catalogo.editar', ({ C, body }) => {
  if (!body.nombre) err(400, 'Datos inválidos: nombre requerido');
  const tipo = body.tipo || 'individual';
  validarRelaciones(null, tipo, body.items, body.incluye);
  const t = { id: nuevoId('tratamientos'), salon_id: 1, categoria_id: body.categoria_id ?? null, codigo: null, nombre: body.nombre, tipo,
    precio: Number(body.precio) || 0, extra: Number(body.extra) || 0, por_semana: Number(body.por_semana) || 0, duracion_min: Number(body.duracion_min) || null, activo: 1,
    orden: Math.max(0, ...D.tratamientos.map((x) => x.orden)) + 1, items: body.items || [], incluye: body.incluye || [], creado_en: ahora(), actualizado_en: ahora() };
  D.tratamientos.push(t);
  return armarTrat(C, t, true);
});
ruta('PUT', '/tratamientos/:id', 'catalogo.editar', ({ C, p, body }) => {
  const t = buscar(D.tratamientos, p.id, 'Tratamiento');
  const tipo = body.tipo || t.tipo;
  validarRelaciones(t, tipo, body.items, body.incluye);
  if (tipo === 'individual' && t.tipo === 'combo') t.incluye = [];
  if (tipo === 'combo' && t.tipo === 'individual') D.tratamientos.forEach((x) => (x.incluye = x.incluye.filter((i) => i !== t.id)));
  const d = sinUndef(vacioNull(body));
  ['precio', 'extra', 'por_semana'].forEach((k) => k in d && (d[k] = Number(d[k]) || 0));
  if ('items' in d) d.items = d.items.map((i) => ({ producto_id: Number(i.producto_id), cantidad: Number(i.cantidad) || 0 }));
  Object.assign(t, d, { actualizado_en: ahora() });
  return armarTrat(C, t, true);
});
ruta('POST', '/tratamientos/:id/duplicar', 'catalogo.editar', ({ C, p }) => {
  const t = buscar(D.tratamientos, p.id, 'Tratamiento');
  D.tratamientos.filter((x) => x.orden > t.orden).forEach((x) => x.orden++);
  const n = { ...structuredClone(t), id: nuevoId('tratamientos'), codigo: null, nombre: `${t.nombre} (copia)`, orden: t.orden + 1 };
  D.tratamientos.push(n);
  return armarTrat(C, n, true);
});
ruta('DELETE', '/tratamientos/:id', 'catalogo.editar', ({ p }) => {
  const t = buscar(D.tratamientos, p.id, 'Tratamiento');
  t.activo = 0;
  D.tratamientos.forEach((x) => (x.incluye = x.incluye.filter((i) => i !== t.id)));
  return { ok: true };
});
ruta('POST', '/tratamientos/aumentar-precios', 'catalogo.editar', ({ body }) => {
  const rd = D.salon.redondeo || 1, f = 1 + (Number(body.porcentaje) || 0) / 100;
  const l = D.tratamientos.filter((t) => t.activo && t.precio > 0);
  l.forEach((t) => (t.precio = Math.ceil((t.precio * f) / rd) * rd));
  return { ok: true, actualizados: l.length };
});
ruta('POST', '/tratamientos/aplicar-sugeridos', 'catalogo.editar', ({ C, body }) => {
  const l = D.tratamientos.filter((t) => t.activo && (!body.ids || body.ids.includes(t.id)));
  const nuevos = l.map((t) => C.calc(t).sugerido);
  l.forEach((t, i) => (t.precio = nuevos[i]));
  return { ok: true, actualizados: l.length };
});

// ABM simples
function simple(base, tabla, permiso, { orden, filtro, baja, alCrear } = {}) {
  ruta('GET', base, permiso, ({ q }) => lim(q, D[tabla].filter((x) => (!baja || q.activos === '0' || x.activo) && (!filtro || filtro(x, q))).sort(orden)));
  ruta('GET', `${base}/:id`, permiso, ({ p }) => buscar(D[tabla], p.id, 'Registro'));
  ruta('POST', base, permiso, ({ body, u }) => {
    const x = { id: nuevoId(tabla), salon_id: 1, ...(alCrear?.(u) || {}), ...vacioNull(body), ...(baja ? { activo: 1 } : {}), creado_en: ahora() };
    if ('monto' in x) x.monto = Number(x.monto) || 0;
    D[tabla].push(x);
    return x;
  });
  ruta('PUT', `${base}/:id`, permiso, ({ p, body }) => {
    const x = buscar(D[tabla], p.id, 'Registro');
    Object.assign(x, sinUndef(vacioNull(body)));
    if ('monto' in body) x.monto = Number(x.monto) || 0;
    return x;
  });
  ruta('DELETE', `${base}/:id`, permiso, ({ p }) => {
    const x = buscar(D[tabla], p.id, 'Registro');
    if (baja) x.activo = 0; else D[tabla] = D[tabla].filter((y) => y !== x);
    return { ok: true };
  });
}
simple('/gastos-fijos', 'gastos_fijos', 'gastos.gestionar', { orden: (a, b) => a.orden - b.orden, baja: true, alCrear: () => ({ orden: D.gastos_fijos.length + 1, detalle: null, observaciones: null }) });
simple('/gastos', 'gastos', 'gastos.gestionar', {
  orden: (a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.id - a.id),
  filtro: (g, q) => enRango(g.fecha, q) && (!q.categoria || g.categoria === q.categoria),
  alCrear: (u) => ({ usuario_id: u.id, compra_id: null, gasto_fijo_id: null }),
});
// ---- Agenda (turnos). En la demo no hay Google: /google/estado lo responde el componente directamente. ----
const sumarMin = (f, m) => { const d = new Date(f.replace(' ', 'T')); d.setMinutes(d.getMinutes() + m); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:00`; };
const fh = (x) => (x && x.length === 16 ? x + ':00' : x?.replace('T', ' '));
function armarTurno(t) {
  const c = D.clientes.find((x) => x.id === t.cliente_id), u = D.usuarios.find((x) => x.id === t.usuario_id);
  return { ...t, cliente: nombreDe(c), cliente_telefono: c?.telefono ?? null, cliente_email: c?.email ?? null,
    tratamiento: D.tratamientos.find((x) => x.id === t.tratamiento_id)?.nombre ?? null, profesional: nombreDe(u), color: u?.color_agenda ?? null, google: null };
}
function datosTurno(body, actual) {
  const d = sinUndef(vacioNull(body));
  for (const k of ['cliente_id', 'usuario_id', 'tratamiento_id']) if (k in d) d[k] = d[k] == null ? null : Number(d[k]);
  if (d.inicio) d.inicio = fh(d.inicio);
  if (d.fin) d.fin = fh(d.fin);
  const inicio = d.inicio || actual?.inicio;
  if (!inicio) err(400, 'Datos inválidos: inicio → Requerido');
  if (!d.fin && (!actual || d.inicio || d.tratamiento_id)) {
    // Igual que la API: duración del tratamiento elegido; al mover, la que ya tenía; si no, 60 min
    const durTrat = D.tratamientos.find((x) => x.id === (d.tratamiento_id ?? actual?.tratamiento_id))?.duracion_min;
    const durActual = actual ? (new Date(actual.fin.replace(' ', 'T')) - new Date(actual.inicio.replace(' ', 'T'))) / 60000 : 0;
    d.fin = sumarMin(inicio, (d.tratamiento_id && durTrat) || durActual || durTrat || 60);
  }
  if ((d.fin || actual.fin) <= inicio) err(400, 'El fin del turno debe ser posterior al inicio');
  return d;
}
function choques(t) {
  const c = t.usuario_id && D.turnos.find((x) => x.id !== t.id && x.usuario_id === t.usuario_id && ['reservado', 'confirmado'].includes(x.estado) && x.inicio < t.fin && x.fin > t.inicio);
  return c ? [`Se superpone con otro turno de la misma profesional (${c.inicio.slice(11, 16)} a ${c.fin.slice(11, 16)})`] : [];
}
ruta('GET', '/turnos', 'turnos.gestionar', ({ q }) => (D.turnos || []).filter((t) => enRango(t.inicio, q) && (!q.usuario_id || t.usuario_id === Number(q.usuario_id))
  && (!q.estado || q.estado.split(',').includes(t.estado))).sort((a, b) => (a.inicio < b.inicio ? -1 : 1)).map(armarTurno));
ruta('GET', '/turnos/profesionales', 'turnos.gestionar', () => D.usuarios.filter((u) => u.activo && u.rol !== 'superadmin')
  .map(({ id, nombre, apellido, rol, color_agenda }) => ({ id, nombre, apellido, rol, color_agenda })).sort((a, b) => a.nombre.localeCompare(b.nombre)));
ruta('GET', '/turnos/:id', 'turnos.gestionar', ({ p }) => armarTurno(buscar(D.turnos, p.id, 'Turno')));
ruta('POST', '/turnos', 'turnos.gestionar', ({ body, u }) => {
  const t = { id: nuevoId('turnos'), salon_id: 1, cliente_id: null, usuario_id: null, tratamiento_id: null, estado: 'reservado', notas: null, ...datosTurno(body), creado_por: u.id, creado_en: ahora() };
  (D.turnos ||= []).push(t);
  return { ...armarTurno(t), avisos: choques(t) };
});
ruta('PUT', '/turnos/:id', 'turnos.gestionar', ({ p, body }) => {
  const t = buscar(D.turnos, p.id, 'Turno');
  Object.assign(t, datosTurno(body, t));
  return { ...armarTurno(t), avisos: choques(t) };
});
ruta('POST', '/turnos/:id/recordatorio', 'turnos.gestionar', ({ p }) => { buscar(D.turnos, p.id, 'Turno'); err(503, 'En la demo no hay Google: los recordatorios por mail se mandan con la app real, conectando el Google del salón'); });
ruta('DELETE', '/turnos/:id', 'turnos.gestionar', ({ p }) => { buscar(D.turnos, p.id, 'Turno'); D.turnos = D.turnos.filter((x) => x.id !== Number(p.id)); return { ok: true }; });

simple('/clientes', 'clientes', 'clientes.gestionar', {
  orden: (a, b) => (a.apellido || '').localeCompare(b.apellido || '') || a.nombre.localeCompare(b.nombre),
  baja: true,
  filtro: (c, q) => !q.q || `${c.nombre} ${c.apellido || ''} ${c.telefono || ''} ${c.email || ''}`.toLowerCase().includes(String(q.q).toLowerCase()),
});

// Atenciones
ruta('GET', '/atenciones', 'atenciones.registrar', ({ u, q }) => {
  const uid = puede(u, 'atenciones.ver_todas') ? Number(q.usuario_id) || null : u.id;
  return lim(q, D.atenciones.filter((a) => (!uid || a.usuario_id === uid) && enRango(a.fecha, q) &&
    (!q.cliente_id || a.cliente_id === Number(q.cliente_id)) && (!q.tratamiento_id || a.tratamiento_id === Number(q.tratamiento_id)) &&
    (!q.estado || a.estado === q.estado)).sort(ordenFecha)).map((a) => armarAtencion(a, u, false));
});
ruta('GET', '/atenciones/:id', 'atenciones.registrar', ({ u, p }) => {
  const a = buscar(D.atenciones, p.id, 'Atención');
  if (!puede(u, 'atenciones.ver_todas') && a.usuario_id !== u.id) err(404, 'Atención no encontrada');
  return armarAtencion(a, u, true);
});
ruta('POST', '/atenciones', 'atenciones.registrar', ({ C, u, body }) => {
  const usuarioId = body.usuario_id && puede(u, 'atenciones.ver_todas') ? Number(body.usuario_id) : u.id;
  const t = C.trat(body.tratamiento_id);
  if (!t || !t.activo) err(404, 'Tratamiento no encontrado o dado de baja');
  const emp = D.usuarios.find((x) => x.id === usuarioId && x.activo) || err(400, 'La empleada indicada no existe o está inactiva');
  if (body.turno_id) {
    const tu = buscar(D.turnos || [], body.turno_id, 'Turno');
    if (!['reservado', 'confirmado'].includes(tu.estado)) err(409, `Ese turno está "${tu.estado}": no se puede registrar su atención`);
  }
  const usos = body.productos ? new Map(body.productos.filter((l) => l.cantidad > 0).map((l) => [Number(l.producto_id), Number(l.cantidad)])) : C.usoDe(t);
  const lineas = [...usos].map(([pid, c]) => ({ producto_id: pid, cantidad: c, costo_unitario: r2(C.cu(C.prod(pid)), 4) }));
  const costo = lineas.reduce((a, l) => a + l.cantidad * l.costo_unitario, 0) + C.extraDe(t);
  const descuento = Number(body.descuento) || 0;
  const cobrado = body.precio_cobrado != null ? Number(body.precio_cobrado) : Math.max(0, t.precio - descuento);
  const a = { id: nuevoId('atenciones'), salon_id: 1, usuario_id: emp.id, tratamiento_id: t.id, cliente_id: body.cliente_id ?? null, turno_id: body.turno_id ?? null,
    fecha: body.fecha || ahora(), precio_lista: t.precio, descuento, precio_cobrado: cobrado, medio_pago: body.medio_pago ?? null, costo_insumos: r2(costo),
    comision_monto: r2((cobrado * emp.comision_pct) / 100), estado: 'registrada', notas: body.notas ?? null, creado_en: ahora(),
    anulada_por: null, anulada_en: null, productos: lineas };
  D.atenciones.push(a);
  const turno = a.turno_id && (D.turnos || []).find((x) => x.id === Number(a.turno_id));
  if (turno) turno.estado = 'atendido';
  const avisos = [];
  for (const l of lineas) {
    const m = moverStock(C, { producto_id: l.producto_id, tipo: 'consumo', cantidad: -l.cantidad, costo_unitario: l.costo_unitario, atencion_id: a.id,
      usuario_id: u.id, motivo: `Atención #${a.id}: ${t.nombre}` });
    if (m.stock < 0) avisos.push(`Stock negativo de "${m.nombre}" (${m.stock} envases): revisá el stock cargado`);
    else if (m.stock <= C.prod(l.producto_id).stock_minimo) avisos.push(`"${m.nombre}" quedó en el mínimo o por debajo`);
  }
  return { ...armarAtencion(a, u, true), avisos };
});
ruta('POST', '/atenciones/:id/anular', 'atenciones.anular', ({ C, u, p, body }) => {
  const a = buscar(D.atenciones, p.id, 'Atención');
  if (a.estado === 'anulada') err(409, 'La atención ya estaba anulada');
  Object.assign(a, { estado: 'anulada', anulada_por: u.id, anulada_en: ahora() });
  const tu = a.turno_id && (D.turnos || []).find((x) => x.id === Number(a.turno_id) && x.estado === 'atendido');
  if (tu) tu.estado = 'confirmado'; // el turno vuelve a quedar pendiente
  for (const l of a.productos) {
    moverStock(C, { producto_id: l.producto_id, tipo: 'ajuste', cantidad: l.cantidad, costo_unitario: l.costo_unitario, atencion_id: a.id,
      usuario_id: u.id, motivo: `Anulación atención #${a.id}${body.motivo ? ': ' + body.motivo : ''}` });
  }
  return armarAtencion(a, u, true);
});

// Stock
ruta('GET', '/stock/movimientos', 'stock.ver', ({ u, q }) => lim(q, D.movimientos.filter((m) => (!q.producto_id || m.producto_id === Number(q.producto_id)) &&
  (!q.tipo || m.tipo === q.tipo) && enRango(m.fecha, q)).sort(ordenFecha)).map((m) => {
  const p = D.productos.find((x) => x.id === m.producto_id);
  const o = { ...m, producto: p?.nombre, medida: p?.medida, usuario: nombreDe(D.usuarios.find((x) => x.id === m.usuario_id)) };
  if (!puede(u, 'costos.ver')) delete o.costo_unitario;
  return o;
}));
ruta('GET', '/stock/alertas', 'stock.ver', () => D.productos.filter((p) => p.activo && p.stock <= p.stock_minimo)
  .map((p) => ({ id: p.id, nombre: p.nombre, categoria: catNombre(p.categoria_id), presentacion: p.presentacion, contenido: p.contenido, medida: p.medida,
    stock: p.stock, stock_minimo: p.stock_minimo, stock_unidades: p.stock * p.contenido })).sort((a, b) => (a.stock - a.stock_minimo) - (b.stock - b.stock_minimo)));
const salida = (tipo, def) => ({ C, u, body }) => {
  if ((body.cantidad != null) === (body.envases != null)) err(400, 'Indicá cantidad o envases (uno solo)');
  return moverStock(C, { producto_id: body.producto_id, tipo, usuario_id: u.id, motivo: body.motivo || def,
    cantidad: body.cantidad != null ? -body.cantidad : undefined, envases: body.envases != null ? -body.envases : undefined });
};
ruta('POST', '/stock/consumo', 'stock.consumir', salida('consumo', 'Consumo suelto'));
ruta('POST', '/stock/merma', 'stock.consumir', salida('merma', 'Merma'));
ruta('POST', '/stock/ajuste', 'stock.ajustar', ({ C, u, body }) => {
  const p = buscar(D.productos, body.producto_id, 'Producto');
  const delta = Math.round((Number(body.stock_real) - p.stock) * 10000) / 10000;
  if (!delta) return { producto_id: p.id, stock: p.stock, sin_cambios: true };
  return moverStock(C, { producto_id: p.id, tipo: 'ajuste', envases: delta, usuario_id: u.id, motivo: body.motivo || 'Recuento físico' });
});

// Compras
ruta('GET', '/compras', 'compras.gestionar', ({ q }) => lim(q, D.compras.filter((c) => enRango(c.fecha, q)).sort(ordenFecha)).map(({ items, ...c }) => c));
ruta('GET', '/compras/:id', 'compras.gestionar', ({ p }) => {
  const c = buscar(D.compras, p.id, 'Compra');
  return { ...c, usuario: nombreDe(D.usuarios.find((u) => u.id === c.usuario_id)),
    items: c.items.map((i) => { const pr = D.productos.find((x) => x.id === i.producto_id); return { ...i, producto: pr?.nombre, presentacion: pr?.presentacion }; }) };
});
ruta('POST', '/compras', 'compras.gestionar', ({ C, u, body }) => {
  const items = body.items || [];
  if (!items.length) err(400, 'Datos inválidos: cargá al menos un producto');
  const id = nuevoId('compras'), fecha = body.fecha || hoy();
  const total = r2(items.reduce((a, i) => a + i.envases * i.costo_envase, 0));
  const c = { id, salon_id: 1, usuario_id: u.id, fecha, proveedor: body.proveedor || null, total, medio_pago: body.medio_pago || null, notas: body.notas || null,
    creado_en: ahora(), items: items.map((i) => ({ id: nuevoId('compra_items'), compra_id: id, producto_id: i.producto_id, envases: i.envases, costo_envase: i.costo_envase })) };
  D.compras.push(c);
  for (const i of items) {
    const p = C.prod(i.producto_id) || err(400, 'Producto inválido');
    moverStock(C, { producto_id: p.id, tipo: 'compra', envases: i.envases, costo_unitario: i.costo_envase / p.contenido, compra_id: id, usuario_id: u.id,
      motivo: `Compra #${id}${c.proveedor ? ' - ' + c.proveedor : ''}` });
    if (i.costo_envase > 0) p.costo = i.costo_envase;
  }
  if (total > 0) D.gastos.push({ id: nuevoId('gastos'), salon_id: 1, usuario_id: u.id, gasto_fijo_id: null, compra_id: id, fecha, categoria: 'Insumos',
    detalle: `Compra #${id}${c.proveedor ? ' - ' + c.proveedor : ''}`, monto: total, medio_pago: c.medio_pago || 'efectivo', comprobante_url: null, creado_en: ahora() });
  const { items: _, ...sinItems } = c;
  return { ...sinItems, items: c.items };
});

// Reportes
ruta('GET', '/reportes/resumen', 'reportes.ver', ({ q }) => {
  const desde = q.desde || hoy().slice(0, 8) + '01', hasta = q.hasta || hoy();
  const at = D.atenciones.filter((a) => a.estado === 'registrada' && enRango(a.fecha, { desde, hasta }));
  const sumar = (l) => ({ atenciones: l.length, ingresos: r2(l.reduce((s, a) => s + a.precio_cobrado, 0)), insumos: r2(l.reduce((s, a) => s + a.costo_insumos, 0)),
    comisiones: r2(l.reduce((s, a) => s + a.comision_monto, 0)) });
  const agrupar = (clave, nombre) => {
    const m = new Map();
    for (const a of at) { const k = clave(a); if (!m.has(k)) m.set(k, []); m.get(k).push(a); }
    return [...m].map(([k, l]) => ({ id: k, nombre: nombre(k), ...sumar(l) })).sort((a, b) => b.ingresos - a.ingresos);
  };
  const tot = sumar(at);
  const gastos = new Map();
  D.gastos.filter((g) => enRango(g.fecha, { desde, hasta })).forEach((g) => gastos.set(g.categoria, (gastos.get(g.categoria) || 0) + g.monto));
  const totalGastos = [...gastos.values()].reduce((a, b) => a + b, 0);
  return {
    desde, hasta,
    totales: { ...tot, gastos: r2(totalGastos), resultado: r2(tot.ingresos - tot.comisiones - totalGastos), margen_bruto: r2(tot.ingresos - tot.insumos - tot.comisiones) },
    por_tratamiento: agrupar((a) => a.tratamiento_id, (id) => D.tratamientos.find((t) => t.id === id)?.nombre),
    por_empleado: agrupar((a) => a.usuario_id, (id) => nombreDe(D.usuarios.find((u) => u.id === id))),
    por_medio_pago: agrupar((a) => a.medio_pago || 'sin dato', (k) => k).map(({ id, nombre, insumos, comisiones, ...r }) => ({ medio_pago: id, ...r })),
    gastos_por_categoria: [...gastos].map(([categoria, total]) => ({ categoria, total })).sort((a, b) => b.total - a.total),
  };
});
ruta('GET', '/reportes/proyeccion', 'reportes.ver', ({ C }) => {
  const sm = C.semanasMes(), cons = C.consumoSemanal();
  let insSem = 0, ingSem = 0;
  const productos = [];
  for (const p of D.productos) {
    const qs = cons.get(p.id);
    if (!qs) continue;
    const g = qs * C.cu(p), envMes = (qs * sm) / p.contenido;
    insSem += g;
    productos.push({ producto_id: p.id, nombre: p.nombre, categoria: catNombre(p.categoria_id), medida: p.medida, presentacion: p.presentacion,
      uso_semana: r2(qs, 3), gasto_semana: r2(g), gasto_quincena: r2(g * 2), gasto_mes: r2(g * sm), envases_mes: r2(envMes, 2), stock: p.stock,
      comprar: Math.max(0, Math.ceil(envMes - p.stock)) });
  }
  const tratamientos = D.tratamientos.filter((t) => t.activo).map((t) => {
    const ci = C.costoInsumos(t), n = Number(t.por_semana) || 0, g = ci * n;
    ingSem += (t.precio || 0) * n;
    return { tratamiento_id: t.id, nombre: t.nombre, tipo: t.tipo, por_semana: n, insumos_atencion: r2(ci), gasto_semana: r2(g), gasto_quincena: r2(g * 2), gasto_mes: r2(g * sm) };
  });
  const fijos = C.totalFijos();
  return { semanas_mes: r2(sm), atenciones_semana: C.atencionesSemana(), atenciones_mes: r2(C.atencionesMes(), 1), fijo_por_atencion: r2(C.fijoPorAtencion()),
    totales: { insumos_semana: r2(insSem), insumos_quincena: r2(insSem * 2), insumos_mes: r2(insSem * sm), gastos_fijos_mes: r2(fijos),
      costo_total_mes: r2(insSem * sm + fijos), ingreso_mes: r2(ingSem * sm), resultado_mes: r2(ingSem * sm - insSem * sm - fijos) },
    tratamientos, productos };
});

/** Punto de entrada: misma firma lógica que fetch a la API. Devuelve { status, data }. */
export async function apiDemo(method, path, body, token) {
  leer();
  const url = new URL(path, 'http://demo');
  const q = Object.fromEntries(url.searchParams);
  for (const r of R) {
    if (r.metodo !== method) continue;
    const m = r.re.exec(url.pathname);
    if (!m) continue;
    try {
      let u = null;
      if (r.permiso) {
        u = D.usuarios.find((x) => `demo-${x.id}` === token && x.activo);
        if (!u) return { status: 401, data: { error: 'Sesión inválida o vencida' } };
        if (r.permiso !== 'token' && !puede(u, r.permiso)) return { status: 403, data: { error: 'No tenés permiso para esta acción' } };
      }
      const data = r.fn({ C: crearCalc(D), u, q, p: m.groups || {}, body: body || {} });
      if (method !== 'GET') {
        if (!path.startsWith('/auth/')) D.modificado = true;
        escribir();
      }
      return { status: 200, data: structuredClone(data) };
    } catch (e) {
      if (e instanceof ErrorDemo) return { status: e.status, data: { error: e.message } };
      console.error(e);
      return { status: 500, data: { error: 'Error interno (demo)' } };
    }
  }
  return { status: 404, data: { error: `Ruta no encontrada: ${method} ${url.pathname}` } };
}
