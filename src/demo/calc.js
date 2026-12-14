// Cálculos de costos para el MODO DEMO (sin API). Es una copia de api/src/services/costos.js adaptada a datos
// en memoria: si cambia la fórmula allá, actualizar acá. El front real nunca usa este archivo.

export const r2 = (n, d = 2) => Math.round((Number(n) || 0) * 10 ** d) / 10 ** d;

export function crearCalc(D) {
  const prod = (id) => D.productos.find((p) => p.id === Number(id));
  const trat = (id) => D.tratamientos.find((t) => t.id === Number(id));
  const cu = (p) => (p && p.contenido > 0 ? p.costo / p.contenido : 0);

  function usoDe(t, seen = new Set()) {
    const m = new Map();
    if (!t || seen.has(t.id)) return m;
    seen.add(t.id);
    for (const it of t.items) {
      const p = prod(it.producto_id);
      if (p && p.activo) m.set(p.id, (m.get(p.id) || 0) + (Number(it.cantidad) || 0));
    }
    if (t.tipo === 'combo') for (const id of t.incluye) for (const [k, c] of usoDe(trat(id), seen)) m.set(k, (m.get(k) || 0) + c);
    return m;
  }
  function extraDe(t, seen = new Set()) {
    if (!t || seen.has(t.id)) return 0;
    seen.add(t.id);
    return (Number(t.extra) || 0) + (t.tipo === 'combo' ? t.incluye.reduce((a, id) => a + extraDe(trat(id), seen), 0) : 0);
  }
  function costoInsumos(t) {
    let total = 0;
    for (const [pid, c] of usoDe(t)) total += c * cu(prod(pid));
    return total + extraDe(t);
  }
  const semanasMes = () => (D.salon.dias_semana > 0 ? D.salon.dias_mes / D.salon.dias_semana : 4);
  const totalFijos = () => D.gastos_fijos.filter((f) => f.activo).reduce((a, f) => a + (Number(f.monto) || 0), 0);
  const atencionesSemana = () => D.tratamientos.filter((t) => t.activo).reduce((a, t) => a + (Number(t.por_semana) || 0), 0);
  const atencionesMes = () => atencionesSemana() * semanasMes();
  const fijoPorAtencion = () => (atencionesMes() > 0 ? totalFijos() / atencionesMes() : 0);

  function calc(t) {
    const insumos = costoInsumos(t), fijo = fijoPorAtencion(), total = insumos + fijo;
    const m = Math.min(Number(D.salon.margen_objetivo) || 0, 95) / 100;
    const rd = Number(D.salon.redondeo) || 1;
    const sugerido = Math.ceil(total / (1 - m) / rd) * rd;
    const precio = Number(t.precio) || 0;
    const ganancia = precio ? precio - total : null;
    const margen = precio ? (ganancia / precio) * 100 : null;
    return { insumos: r2(insumos), fijo: r2(fijo), total: r2(total), sugerido, ganancia: ganancia == null ? null : r2(ganancia), margen: margen == null ? null : r2(margen, 1) };
  }
  function consumoSemanal() {
    const m = new Map();
    for (const t of D.tratamientos) {
      const n = Number(t.por_semana) || 0;
      if (!n || !t.activo) continue;
      for (const [pid, c] of usoDe(t)) m.set(pid, (m.get(pid) || 0) + c * n);
    }
    return m;
  }
  return { prod, trat, cu, usoDe, extraDe, costoInsumos, semanasMes, totalFijos, atencionesSemana, atencionesMes, fijoPorAtencion, calc, consumoSemanal };
}
