// Datos de la DEMO: el catálogo del Excel + un salón "en uso" desde el 1° del mes anterior hasta hoy.
// Se simula día por día (compras, atenciones, mermas, pagos de gastos fijos) para que stock, costos,
// comisiones y reportes sean coherentes entre sí. Determinístico (misma semilla → mismos datos) salvo
// las fechas, que se calculan relativas a HOY para que la demo siempre se vea al día.
import { crearCalc, r2 } from './calc';

// ---- Catálogo (mismo SEED del index.html original) ----
const P = [ // codigo, categoría, nombre, presentación, contenido, medida, costo, obs
  ['primer', 'Manicuría', 'Primer / Adherente', 'Unidad', 30, 'usos', 15000, 'PAO: 12 meses'],
  ['base', 'Manicuría', 'Base Coat', 'Unidad', 30, 'usos', 18000, 'PAO: 12 meses'],
  ['top', 'Manicuría', 'Top Coat', 'Unidad', 30, 'usos', 18000, 'PAO: 12 meses'],
  ['alcohol', 'Manicuría', 'Alcohol / Sanitizante', 'Litro', 20, 'usos', 4000, 'Uso diario frecuente'],
  ['semi', 'Manicuría', 'Geles / Esmaltes Semipermanentes', 'Unidad', 30, 'usos', 12000, 'PAO: 18 meses'],
  ['limas', 'Manicuría', 'Limas y Buffer', 'Unidad', 5, 'usos', 2500, 'Desgaste rápido / Descartable'],
  ['polygel', 'Manicuría', 'Polygel (Tubo)', 'Unidad', 36, 'porciones', 22000, 'Kapping usa 2 porciones, esculpidas 3'],
  ['solution', 'Manicuría', 'Solution / Alcohol isopropílico', 'Unidad', 25, 'usos', 8000, 'PAO: 12 meses'],
  ['gelcons', 'Manicuría', 'Gel de construcción', 'Unidad', 20, 'usos', 20000, 'PAO: 12 meses'],
  ['moldes', 'Manicuría', 'Moldes / Tips Dual System', 'Caja', 20, 'usos', 15000, 'Reutilizables/Descartables'],
  ['tipssoft', 'Manicuría', 'Tips de Soft Gel (Caja x 100)', 'Caja', 100, 'tips', 25000, '5 tips por servicio aprox.'],
  ['gluegel', 'Manicuría', 'Adhesivo para Soft Gel (Glue Gel)', 'Unidad', 20, 'usos', 18000, 'PAO: 12 meses'],
  ['kitlift', 'Pestañas y Cejas', 'Kit de Lifting (Lotion 1, 2, 3)', 'Kit', 22, 'usos', 35000, 'PAO: 3 a 6 meses'],
  ['bighud', 'Pestañas y Cejas', 'Bighud / Moldes de silicona', 'Par', 20, 'usos', 6000, 'Reutilizables esterilizados'],
  ['henna', 'Pestañas y Cejas', 'Tintura para cejas / Henna', 'Unidad', 20, 'usos', 16000, 'PAO: 6 meses'],
  ['cera', 'Pestañas y Cejas', 'Cera / Bandas depilatorias', 'Pack', 25, 'usos', 10000, 'Rendimiento por zona'],
  ['kitlam', 'Pestañas y Cejas', 'Kit de Laminado', 'Kit', 18, 'usos', 32000, 'PAO: 3 a 6 meses'],
  ['esmpies', 'Belleza de Pies', 'Esmaltes y Base/Top de pies', 'Unidad', 30, 'usos', 12000, 'PAO: 12 meses'],
  ['reconst', 'Belleza de Pies', 'Gel acrílico / Reconstructor', 'Unidad', 20, 'usos', 20000, 'PAO: 12 meses'],
  ['exfol', 'Belleza de Pies', 'Exfoliante y Crema hidratante', 'Pote', 22, 'usos', 18000, 'Uso por sesión de spa'],
  ['sales', 'Belleza de Pies', 'Sales de baño / Ablandador', 'Pote', 25, 'usos', 15000, 'Uso por sesión de spa'],
  ['gelneutro', 'Depilación Láser', 'Gel neutro conductor', 'Litro', 22, 'usos', 9000, 'Rendimiento por zona'],
  ['descart', 'Depilación Láser', 'Descartables (Camilla y barbijos)', 'Unidad', 1, 'unidades', 300, '100% Descartable'],
  ['gasas', 'Retiro de Tatuajes', 'Gasas y Solución fisiológica', 'Pack', 15, 'usos', 5000, 'Uso por sesión'],
  ['aposit', 'Retiro de Tatuajes', 'Apósitos / Cinta micropore', 'Rollos', 20, 'usos', 4000, 'Uso por sesión'],
  ['carbon', 'Hollywood Peel', 'Carbón activado líquido', 'Frasco', 22, 'usos', 45000, 'Rendimiento por sesión'],
  ['geldesc', 'Hollywood Peel', 'Gel descongestivo post-peel', 'Pote', 25, 'usos', 22000, 'PAO: 12 meses'],
];
const BASE = [['primer', 1], ['base', 1], ['top', 1], ['alcohol', 1]];
const T = [ // codigo, categoría, nombre, tipo, items | incluye, por semana, precio, duración
  ['t_semi', 'Manicuría', 'Semipermanente', 'individual', [...BASE, ['semi', 1], ['limas', 1]], 10, 18000, 60],
  ['t_kpoly', 'Manicuría', 'Kapping Polygel', 'individual', [...BASE, ['polygel', 2], ['solution', 1]], 5, 24000, 90],
  ['t_kgel', 'Manicuría', 'Kapping Gel', 'individual', [...BASE, ['gelcons', 1]], 5, 22000, 90],
  ['t_espoly', 'Manicuría', 'Esculpidas en Polygel', 'individual', [...BASE, ['polygel', 3], ['moldes', 1]], 5, 32000, 120],
  ['t_soft', 'Manicuría', 'Soft Gel', 'individual', [...BASE, ['tipssoft', 5], ['gluegel', 1]], 5, 28000, 120],
  ['t_lift', 'Pestañas y Cejas', 'Lifting de pestañas', 'individual', [['kitlift', 1], ['bighud', 1]], 5, 22000, 60],
  ['t_perf', 'Pestañas y Cejas', 'Perfilado de cejas', 'individual', [['henna', 1], ['cera', 1]], 5, 9000, 30],
  ['t_lam', 'Pestañas y Cejas', 'Laminado de cejas', 'individual', [['kitlam', 1]], 5, 20000, 60],
  ['t_c1', 'Pestañas y Cejas', 'Combo: Lifting + Perfilado + Laminado', 'combo', ['t_lift', 't_perf', 't_lam'], 0, 45000, 120],
  ['t_c2', 'Pestañas y Cejas', 'Combo: Lifting + Perfilado', 'combo', ['t_lift', 't_perf'], 0, 28000, 90],
  ['t_c3', 'Pestañas y Cejas', 'Combo: Perfilado + Laminado', 'combo', ['t_perf', 't_lam'], 0, 26000, 90],
  ['t_psemi', 'Belleza de Pies', 'Semipermanente en pies', 'individual', [['esmpies', 1]], 10, 15000, 60],
  ['t_prec', 'Belleza de Pies', 'Reconstrucción', 'individual', [['reconst', 1]], 5, 20000, 60],
  ['t_pspa', 'Belleza de Pies', 'Spa de pies (Otoño/Invierno)', 'individual', [['exfol', 1], ['sales', 1]], 5, 6500, 45],
  ['t_laser', 'Depilación Láser', 'Depilación Láser', 'individual', [['gelneutro', 1], ['descart', 1]], 10, 25000, 45],
  ['t_tattoo', 'Retiro de Tatuajes', 'Retiro de Tatuajes', 'individual', [['gasas', 1], ['aposit', 1]], 5, 35000, 45],
  ['t_peel', 'Hollywood Peel', 'Hollywood Peel', 'individual', [['carbon', 1], ['geldesc', 1]], 5, 38000, 60],
];
const FIJOS = [ // categoría, detalle, monto, obs, día de pago
  ['Alquiler', 'Local Av. Rivadavia 4520', 450000, 'Ajuste trimestral por IPC', 5],
  ['Luz', 'Edenor', 68000, 'Sube en verano por el aire', 12],
  ['Gas', 'Metrogas', 21000, '', 14],
  ['Agua', 'AySA', 14000, '', 15],
  ['Internet', 'Fibra 300 MB', 19000, '', 10],
  ['Limpieza', 'Productos + servicio 2 veces por semana', 45000, '', 7],
  ['Publicidad/Marketing', 'Instagram Ads', 60000, 'Campaña mensual', 3],
  ['Sueldos/Comisiones', '', 0, 'Las comisiones se calculan en cada atención', 0],
];
const PROVEEDOR = {
  'Manicuría': 'Distribuidora Nails Pro', 'Belleza de Pies': 'Distribuidora Nails Pro', 'Pestañas y Cejas': 'Lash Store',
  'Depilación Láser': 'Insumos Médicos Sur', 'Retiro de Tatuajes': 'Insumos Médicos Sur', 'Hollywood Peel': 'Dermo Supply',
};
const NOMBRES = ['Florencia', 'Agustina', 'Micaela', 'Lucía', 'Julieta', 'Carolina', 'Romina', 'Paula', 'Belén', 'Daniela', 'Natalia', 'Celeste',
  'Rocío', 'Milagros', 'Antonella', 'Brenda', 'Victoria', 'Jimena', 'Melina', 'Lorena', 'Sofía', 'Carla', 'Noelia', 'Mariana', 'Ayelén',
  'Luciana', 'Pilar', 'Josefina', 'Candela', 'Abril', 'Malena', 'Guadalupe', 'Rosario', 'Tamara', 'Silvina', 'Verónica', 'Gisela', 'Ailén',
  'Evangelina', 'Laura', 'Mónica', 'Andrea', 'Cecilia', 'Ximena', 'Bianca'];
const APELLIDOS = ['González', 'Rodríguez', 'Gómez', 'Fernández', 'López', 'Díaz', 'Martínez', 'Pérez', 'García', 'Sánchez', 'Romero', 'Sosa',
  'Álvarez', 'Torres', 'Ruiz', 'Ramírez', 'Flores', 'Acosta', 'Benítez', 'Medina', 'Herrera', 'Aguirre', 'Pereyra', 'Gutiérrez', 'Giménez',
  'Molina', 'Silva', 'Castro', 'Rojas', 'Ortiz', 'Núñez', 'Luna', 'Juárez', 'Cabrera', 'Ríos', 'Ferreyra', 'Godoy', 'Morales', 'Domínguez', 'Vega'];
const NOTAS = ['Alérgica al látex', 'Prefiere turnos a la mañana', 'Uñas finas, no limar de más', 'Piel sensible: hacer prueba de parche',
  'Le gustan los tonos nude', 'Viene cada 3 semanas', 'Embarazada: evitar láser', 'Pide siempre con Camila'];
const MOTIVOS_MERMA = ['Se cayó y se rompió', 'Vencido', 'Se secó el producto', 'Derrame en el box', 'Pinceles dañados'];

// ---- Utilidades ----
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const z = (n) => String(n).padStart(2, '0');
const fechaISO = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
const conHora = (d, min) => `${fechaISO(d)} ${z(Math.floor(min / 60))}:${z(min % 60)}:00`;
const ceil05 = (n) => Math.max(0.5, Math.ceil(n * 2) / 2);

export const PASSWORD_DEMO = 'Demo1234';
// Subirla cuando cambia la forma de los datos: las demos guardadas en el navegador se regeneran solas
export const VERSION_DEMO = 2;

export function generarDatos(hoy = new Date()) {
  const rnd = mulberry32(20261211);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const entre = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pesado = (pares) => { let x = rnd() * pares.reduce((s, [, w]) => s + w, 0); for (const [v, w] of pares) { if ((x -= w) < 0) return v; } return pares[pares.length - 1][0]; };

  const D = { version: VERSION_DEMO, seq: {}, gastos: [], clientes: [], atenciones: [], compras: [], movimientos: [] };
  const nuevoId = (t) => (D.seq[t] = (D.seq[t] || 0) + 1);
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const inicioISO = fechaISO(inicio) + ' 08:00:00';

  D.salon = {
    id: 1, slug: 'demo', nombre: 'Centro de Estética', razon_social: 'Gabriela Estética SRL', cuit: '30-71234567-8', telefono: '11 4567-8910',
    email: 'hola@centroestetica.com.ar', direccion: 'Av. Rivadavia 4520, CABA', logo_url: null, color_primario: '#b4517a', color_suave: '#f6e3eb',
    margen_objetivo: 50, dias_mes: 20, dias_semana: 5, redondeo: 500, moneda: 'ARS', zona_horaria: 'America/Argentina/Buenos_Aires', activo: 1,
  };
  const U = (nombre, apellido, email, rol, comision_pct, color_agenda, activo = 1) => ({
    id: nuevoId('usuarios'), salon_id: 1, nombre, apellido, email, rol, telefono: `11 ${entre(3000, 6999)}-${entre(1000, 9999)}`, dni: String(entre(30000000, 44000000)),
    comision_pct, color_agenda, activo, debe_cambiar_pass: 0, ultimo_acceso: null, creado_en: inicioISO, actualizado_en: inicioISO,
  });
  D.usuarios = [
    U('Gaby', 'Morales', 'gaby@demo.local', 'dueno', 0, '#b4517a'),
    U('Camila', 'Ríos', 'camila@demo.local', 'empleado', 35, '#5b5bd6'),
    U('Valentina', 'López', 'valentina@demo.local', 'empleado', 35, '#2e7d4f'),
    U('Sol', 'Fernández', 'sol@demo.local', 'encargado', 30, '#b26a00'),
    U('Martina', 'Paz', 'martina@demo.local', 'empleado', 30, '#7a6d73', 0),
  ];
  const [gaby, camila, valentina, sol] = D.usuarios;

  const cats = [...new Set([...P.map((p) => p[1]), ...T.map((t) => t[1])])];
  D.categorias = cats.map((nombre, i) => ({ id: nuevoId('categorias'), salon_id: 1, nombre, orden: i + 1, activo: 1 }));
  const catId = (n) => D.categorias.find((c) => c.nombre === n).id;

  // Costos: arrancan ~7% más baratos y se actualizan con cada compra hasta llegar a los del Excel
  const costoFinal = {};
  D.productos = P.map(([codigo, cat, nombre, presentacion, contenido, medida, costo, obs]) => {
    costoFinal[codigo] = costo;
    return { id: nuevoId('productos'), salon_id: 1, categoria_id: catId(cat), codigo, nombre, presentacion, contenido, medida,
      costo: Math.round((costo * 0.93) / 100) * 100, stock: 0, stock_minimo: 0, observaciones: obs, activo: 1, creado_en: inicioISO, actualizado_en: inicioISO };
  });
  const porCodigo = (c) => D.productos.find((p) => p.codigo === c);

  D.tratamientos = T.map(([codigo, cat, nombre, tipo, , por_semana, precio, duracion_min], i) => ({
    id: nuevoId('tratamientos'), salon_id: 1, categoria_id: catId(cat), codigo, nombre, tipo, precio, extra: 0, por_semana, duracion_min, activo: 1, orden: i + 1,
    items: [], incluye: [], creado_en: inicioISO, actualizado_en: inicioISO,
  }));
  T.forEach(([codigo, , , tipo, x]) => {
    const t = D.tratamientos.find((y) => y.codigo === codigo);
    if (tipo === 'individual') t.items = x.map(([pc, cantidad]) => ({ producto_id: porCodigo(pc).id, cantidad }));
    else t.incluye = x.map((tc) => D.tratamientos.find((y) => y.codigo === tc).id);
  });

  D.gastos_fijos = FIJOS.map(([categoria, detalle, monto, observaciones], i) => ({ id: nuevoId('gastos_fijos'), salon_id: 1, categoria, detalle, monto, observaciones, activo: 1, orden: i + 1 }));

  // Clientas
  const usados = new Set();
  for (let i = 0; i < 46; i++) {
    let n, a;
    do { n = pick(NOMBRES); a = pick(APELLIDOS); } while (usados.has(n + a));
    usados.add(n + a);
    const nac = new Date(entre(1970, 2004), entre(0, 11), entre(1, 28));
    D.clientes.push({ id: nuevoId('clientes'), salon_id: 1, nombre: n, apellido: a, telefono: `11 ${entre(3000, 6999)}-${entre(1000, 9999)}`,
      email: rnd() < 0.5 ? `${n}.${a}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') + '@gmail.com' : null,
      fecha_nac: rnd() < 0.6 ? fechaISO(nac) : null, notas: rnd() < 0.25 ? pick(NOTAS) : null, activo: 1, creado_en: inicioISO });
  }
  const frecuentes = D.clientes.slice(0, 18); // vuelven más seguido

  // ---- Stock inicial y mínimos según el consumo estimado ----
  const C = crearCalc(D);
  const consumo = C.consumoSemanal();
  const mov = (p, m) => {
    p.stock = Math.round((p.stock + m.envases) * 10000) / 10000;
    D.movimientos.push({ id: nuevoId('movimientos'), salon_id: 1, producto_id: p.id, usuario_id: m.usuario_id ?? gaby.id, tipo: m.tipo,
      cantidad: r2(m.envases * p.contenido, 3), envases: r2(m.envases, 4), stock_resultante: p.stock, costo_unitario: r2(m.costo_unitario ?? C.cu(p), 4),
      atencion_id: m.atencion_id ?? null, compra_id: m.compra_id ?? null, motivo: m.motivo ?? null, fecha: m.fecha });
  };
  for (const p of D.productos) {
    const sem = consumo.get(p.id) || 0;
    p.stock_minimo = sem ? ceil05(sem / p.contenido) : 0;
    const inicial = sem ? Math.ceil((sem * 2.5) / p.contenido) + 1 : 2;
    mov(p, { tipo: 'inicial', envases: inicial, fecha: inicioISO, motivo: 'Carga inicial (recuento)' });
  }

  // ---- Compras ----
  // Días enteros entre el inicio y hoy (a medianoche: con la hora actual, después del mediodía se redondeaba a un día de más)
  const dias = Math.round((new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) - inicio) / 86400000);
  function comprar(prods, d, min, emergencia) {
    const progreso = Math.min(1, (d - inicio) / (hoy - inicio || 1));
    const porProv = new Map();
    for (const p of prods) {
      const prov = PROVEEDOR[D.categorias.find((c) => c.id === p.categoria_id).nombre];
      if (!porProv.has(prov)) porProv.set(prov, []);
      porProv.get(prov).push(p);
    }
    for (const [proveedor, lista] of porProv) {
      const id = nuevoId('compras');
      const fecha = conHora(d, min);
      const items = lista.map((p) => {
        const sem = consumo.get(p.id) || 0;
        const envases = Math.max(1, Math.ceil((sem * 2) / p.contenido));
        const costo_envase = Math.round((costoFinal[p.codigo] * (0.93 + 0.07 * progreso)) / 100) * 100;
        p.costo = costo_envase;
        mov(p, { tipo: 'compra', envases, costo_unitario: costo_envase / p.contenido, compra_id: id, fecha, motivo: `Compra #${id} - ${proveedor}` });
        return { id: nuevoId('compra_items'), compra_id: id, producto_id: p.id, envases, costo_envase };
      });
      const total = items.reduce((a, i) => a + i.envases * i.costo_envase, 0);
      D.compras.push({ id, salon_id: 1, usuario_id: emergencia ? sol.id : gaby.id, fecha: fechaISO(d), proveedor, total, medio_pago: 'transferencia',
        notas: emergencia ? 'Reposición urgente' : null, creado_en: fecha, items });
      D.gastos.push({ id: nuevoId('gastos'), salon_id: 1, usuario_id: gaby.id, gasto_fijo_id: null, compra_id: id, fecha: fechaISO(d), categoria: 'Insumos',
        detalle: `Compra #${id} - ${proveedor}`, monto: total, medio_pago: 'transferencia', comprobante_url: null, creado_en: fecha });
    }
  }

  // ---- Quién atiende cada categoría ----
  const atiende = {
    'Manicuría': [[camila, 6], [sol, 3], [gaby, 1]], 'Belleza de Pies': [[camila, 5], [sol, 4]],
    'Pestañas y Cejas': [[valentina, 8], [gaby, 2]], 'Depilación Láser': [[sol, 6], [gaby, 4]],
    'Retiro de Tatuajes': [[gaby, 7], [sol, 3]], 'Hollywood Peel': [[gaby, 5], [valentina, 5]],
  };
  const pesosTrat = D.tratamientos.map((t) => [t, t.por_semana || 1.5]);
  const MEDIOS = [['efectivo', 33], ['transferencia', 30], ['mercadopago', 22], ['debito', 10], ['credito', 5]];
  const ahoraMin = hoy.getHours() * 60 + hoy.getMinutes();

  // ---- Simulación día por día ----
  for (let i = 0; i <= dias; i++) {
    const d = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
    const esHoy = i === dias;
    const dow = d.getDay();

    // Pago de gastos fijos en su día del mes
    for (const [k, f] of D.gastos_fijos.entries()) {
      const dia = FIJOS[k][4];
      if (f.monto > 0 && dia === d.getDate() && (!esHoy || ahoraMin > 11 * 60)) {
        D.gastos.push({ id: nuevoId('gastos'), salon_id: 1, usuario_id: gaby.id, gasto_fijo_id: f.id, compra_id: null, fecha: fechaISO(d), categoria: f.categoria,
          detalle: f.detalle || null, monto: f.monto, medio_pago: f.categoria === 'Alquiler' ? 'transferencia' : 'debito', comprobante_url: null, creado_en: conHora(d, 11 * 60) });
      }
    }
    if (dow === 0) continue; // domingo cerrado

    // Compra programada a la mañana si algo está bajo el mínimo (los últimos días no: así se ven alertas)
    if (dias - i > 5) {
      const bajos = D.productos.filter((p) => p.stock_minimo && p.stock < p.stock_minimo * 1.3 && rnd() < 0.7);
      if (bajos.length) comprar(bajos, d, 8 * 60 + 30);
    }

    // Atenciones del día
    const n = dow === 6 ? entre(7, 10) : entre(12, 17);
    const horas = Array.from({ length: n }, () => entre(9 * 60, 19 * 60 + 30)).sort((a, b) => a - b);
    for (const min of horas) {
      if (esHoy && min > ahoraMin - 20) break; // hoy: solo lo que ya pasó
      const t = pesado(pesosTrat);
      const cat = D.categorias.find((c) => c.id === t.categoria_id).nombre;
      const emp = pesado(atiende[cat]);
      const fecha = conHora(d, min);

      const uso = C.usoDe(t);
      if (rnd() < 0.15) { // a veces se usa un poco más de algo
        const k = pick([...uso.keys()]);
        uso.set(k, uso.get(k) + 1);
      }
      // Si no alcanza, reposición urgente antes de atender
      const faltan = [...uso].map(([pid, c]) => C.prod(pid)).filter((p) => p.stock - uso.get(p.id) / p.contenido < 0);
      if (faltan.length) comprar(faltan, d, Math.max(8 * 60, min - 60), true);

      const lineas = [...uso].map(([pid, c]) => ({ producto_id: pid, cantidad: c, costo_unitario: r2(C.cu(C.prod(pid)), 4) }));
      const costo = lineas.reduce((a, l) => a + l.cantidad * l.costo_unitario, 0) + C.extraDe(t);
      const descuento = rnd() < 0.08 ? Math.round((t.precio * 0.1) / 500) * 500 : 0;
      const cobrado = t.precio - descuento;
      const cliente = rnd() < 0.8 ? (rnd() < 0.6 ? pick(frecuentes) : pick(D.clientes)) : null;
      const id = nuevoId('atenciones');
      const anulada = !esHoy && rnd() < 0.006;
      D.atenciones.push({ id, salon_id: 1, usuario_id: emp.id, tratamiento_id: t.id, cliente_id: cliente?.id ?? null, turno_id: null, fecha,
        precio_lista: t.precio, descuento, precio_cobrado: cobrado, medio_pago: pesado(MEDIOS), costo_insumos: r2(costo),
        comision_monto: r2((cobrado * emp.comision_pct) / 100), estado: anulada ? 'anulada' : 'registrada',
        notas: descuento ? 'Descuento clienta frecuente' : null, creado_en: fecha, anulada_por: anulada ? gaby.id : null,
        anulada_en: anulada ? conHora(d, min + 15) : null, productos: lineas });
      for (const l of lineas) {
        mov(C.prod(l.producto_id), { tipo: 'consumo', envases: -l.cantidad / C.prod(l.producto_id).contenido, costo_unitario: l.costo_unitario,
          atencion_id: id, usuario_id: emp.id, fecha, motivo: `Atención #${id}: ${t.nombre}` });
      }
      if (anulada) {
        for (const l of lineas) {
          mov(C.prod(l.producto_id), { tipo: 'ajuste', envases: l.cantidad / C.prod(l.producto_id).contenido, costo_unitario: l.costo_unitario,
            atencion_id: id, usuario_id: gaby.id, fecha: conHora(d, min + 15), motivo: `Anulación atención #${id}: se cargó por error` });
        }
      }
    }

    // Mermas y consumos sueltos ocasionales
    if (!esHoy && rnd() < 0.08) {
      const p = pick(D.productos.filter((x) => x.stock > 0.3));
      mov(p, { tipo: 'merma', envases: -Math.min(p.stock, p.contenido >= 20 ? 0.25 : 1), usuario_id: pick([camila, valentina, sol]).id,
        fecha: conHora(d, entre(10 * 60, 18 * 60)), motivo: pick(MOTIVOS_MERMA) });
    }
    if (!esHoy && dow === 1) {
      const p = porCodigo('alcohol');
      if (p.stock > 0.2) mov(p, { tipo: 'consumo', envases: -0.1, usuario_id: sol.id, fecha: conHora(d, 9 * 60), motivo: 'Limpieza semanal de boxes' });
    }
  }

  // Último costo = el del Excel (para que los precios sugeridos coincidan con la app original)
  for (const p of D.productos) p.costo = costoFinal[p.codigo];

  // Últimos accesos
  const hoyStr = fechaISO(hoy);
  for (const u of D.usuarios.filter((x) => x.activo)) u.ultimo_acceso = `${hoyStr} ${z(Math.max(8, hoy.getHours() - entre(0, 2)))}:${z(entre(0, 59))}:00`;
  D.usuarios[4].ultimo_acceso = conHora(new Date(inicio.getFullYear(), inicio.getMonth(), 20), 18 * 60);

  // ---- Agenda: turnos desde ahora hasta dentro de 10 días (lunes a sábado, 9 a 19 h) ----
  D.turnos = [];
  const ahoraMinTurnos = hoy.getHours() * 60 + hoy.getMinutes();
  const individuales = D.tratamientos.filter((t) => t.tipo === 'individual');
  for (let i = 0; i <= 10; i++) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i);
    if (d.getDay() === 0) continue;
    for (const prof of [camila, valentina, sol, gaby]) {
      let min = 9 * 60 + (prof === gaby ? 120 : 0);
      const finDia = d.getDay() === 6 ? 14 * 60 : 19 * 60;
      while (min < finDia) {
        const t = pesado(individuales.map((x) => [x, x.por_semana || 1]));
        const dur = t.duracion_min || 60;
        if (rnd() < (prof === gaby ? 0.3 : 0.6) && min + dur <= finDia && (i > 0 || min > ahoraMinTurnos + 30)) {
          const c = pick(rnd() < 0.6 ? frecuentes : D.clientes);
          D.turnos.push({ id: nuevoId('turnos'), salon_id: 1, cliente_id: c.id, usuario_id: prof.id, tratamiento_id: t.id,
            inicio: conHora(d, min), fin: conHora(d, min + dur), estado: rnd() < (i < 3 ? 0.75 : 0.35) ? 'confirmado' : 'reservado',
            notas: rnd() < 0.12 ? pick(['Primera vez', 'Trae diseño', 'Pidió con Camila', 'Avisar si se libera antes']) : null, creado_por: gaby.id, creado_en: inicioISO });
          min += dur + (rnd() < 0.4 ? 15 : 0);
        } else {
          min += 30;
        }
      }
    }
  }

  return D;
}
