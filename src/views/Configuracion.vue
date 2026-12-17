<script setup>
import { avisar } from '../lib/dialogo';
// Parámetros de cálculo y marca del salón (pestaña "Configuración" del original) + exportar a Excel.
import { ref, onMounted } from 'vue';
import { useSesion } from '../stores/sesion';
import { get, put } from '../lib/api';
import { intentar } from '../lib/ui';
import { hoy } from '../lib/formato';

const s = useSesion();
const f = ref(null);
const CAMPOS = ['nombre', 'razon_social', 'cuit', 'telefono', 'email', 'direccion', 'logo_url', 'color_primario', 'color_suave', 'margen_objetivo', 'dias_semana', 'dias_mes', 'redondeo', 'recordatorio_min', 'recordar_clientes'];

onMounted(async () => {
  const salon = await intentar(() => get('/salon'));
  if (salon) f.value = { ...Object.fromEntries(CAMPOS.map((k) => [k, salon[k] ?? ''])), recordatorio_min: salon.recordatorio_min ?? 1440, recordar_clientes: salon.recordar_clientes ?? 0 };
});

async function guardar() {
  const r = await intentar(() => put('/salon', f.value), 'Configuración guardada');
  if (r) s.actualizarSalon(r);
}

// Exportar a Excel (igual que el original): carga SheetJS desde CDN solo cuando hace falta
async function exportar() {
  const datos = await intentar(() => Promise.all([get('/tratamientos'), get('/productos'), get('/reportes/proyeccion'), get('/gastos-fijos')]));
  if (!datos) return;
  const [tratamientos, productos, proy, fijos] = datos;
  const go = () => {
    const XLSX = window.XLSX, wb = XLSX.utils.book_new();
    const add = (rows, name) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name);
    const gastoProd = new Map(proy.productos.map((p) => [p.producto_id, p]));
    add(tratamientos.map((t) => ({ 'Categoría': t.categoria, 'Tratamiento': t.nombre, 'Tipo': t.tipo === 'combo' ? 'Combo' : 'Individual',
      'Costo insumos': Math.round(t.calculo.insumos), 'Costo fijo': Math.round(t.calculo.fijo), 'Costo total': Math.round(t.calculo.total),
      'Precio sugerido': t.calculo.sugerido, 'Precio': t.precio || '', 'Ganancia': t.calculo.ganancia == null ? '' : Math.round(t.calculo.ganancia),
      'Margen %': t.calculo.margen == null ? '' : Math.round(t.calculo.margen), 'Atenciones/semana': t.por_semana })), 'Precios');
    const prod = new Map(productos.map((p) => [p.id, p]));
    add(tratamientos.flatMap((t) => t.items.map((i) => { const p = prod.get(i.producto_id);
      return { 'Tratamiento': t.nombre, 'Producto': p?.nombre, 'Cantidad': i.cantidad, 'Medida': p?.medida, 'Costo x atención': Math.round(i.cantidad * (p?.costo_unidad || 0)) }; })), 'Productos x tratamiento');
    add(productos.map((p) => { const g = gastoProd.get(p.id);
      return { 'Categoría': p.categoria, 'Producto': p.nombre, 'Presentación': p.presentacion, 'Rinde': p.contenido, 'Medida': p.medida, 'Costo envase': p.costo,
        'Costo x unidad': Math.round(p.costo_unidad), 'Stock': p.stock, 'Gasto semanal': g?.gasto_semana || 0, 'Gasto quincenal': g?.gasto_quincena || 0,
        'Gasto mensual': g?.gasto_mes || 0, 'Observaciones': p.observaciones }; }), 'Productos');
    add(fijos.map((x) => ({ 'Categoría': x.categoria, 'Detalle': x.detalle, 'Costo mensual': +x.monto || 0, 'Observaciones': x.observaciones })), 'Gastos Fijos');
    XLSX.writeFile(wb, `estetica-${hoy()}.xlsx`);
  };
  if (window.XLSX) return go();
  const sc = document.createElement('script');
  sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  sc.onload = go;
  sc.onerror = () => avisar('Para exportar a Excel se necesita conexión a internet.');
  document.head.appendChild(sc);
}
</script>

<template>
  <template v-if="f">
    <div class="card"><h2>Parámetros</h2><p class="hint">Afectan todos los cálculos.</p>
      <div class="grid">
        <label class="field"><span>Margen objetivo (%)</span><input v-model.number="f.margen_objetivo" class="n" type="number" min="0" max="95"><span>Ganancia deseada sobre el precio de venta.</span></label>
        <label class="field"><span>Días laborables por semana</span><input v-model.number="f.dias_semana" class="n" type="number" min="1" max="7"><span>En el Excel: 5.</span></label>
        <label class="field"><span>Días laborables por mes</span><input v-model.number="f.dias_mes" class="n" type="number" min="1" max="31"><span>En el Excel: 20 (= 4 semanas).</span></label>
        <label class="field"><span>Redondear precio sugerido a</span><input v-model.number="f.redondeo" class="n" type="number" min="1" step="100"><span>Ej.: 500.</span></label>
      </div>
    </div>
    <div class="card"><h2>Salón y marca</h2><p class="hint">El nombre, el logo y los colores se ven en toda la app (también en el celular).</p>
      <div class="grid">
        <label class="field"><span>Nombre</span><input v-model="f.nombre"></label>
        <label class="field"><span>Color principal</span><input v-model="f.color_primario" type="color"></label>
        <label class="field"><span>Color suave (fondos)</span><input v-model="f.color_suave" type="color"></label>
        <label class="field"><span>URL del logo</span><input v-model="f.logo_url" placeholder="https://…"></label>
        <label class="field"><span>Razón social</span><input v-model="f.razon_social"></label>
        <label class="field"><span>CUIT</span><input v-model="f.cuit"></label>
        <label class="field"><span>Teléfono</span><input v-model="f.telefono"></label>
        <label class="field"><span>Email</span><input v-model="f.email"></label>
        <label class="field"><span>Dirección</span><input v-model="f.direccion"></label>
      </div>
    </div>
    <div class="card"><h2>Agenda y recordatorios</h2>
      <p class="hint">Con Google conectado (desde la Agenda), cada turno se copia al Google Calendar de la profesional con un aviso por mail,
        y el día anterior se manda un recordatorio por Gmail desde la cuenta del salón.</p>
      <div class="grid">
        <label class="field"><span>Aviso de Google Calendar</span>
          <select v-model.number="f.recordatorio_min">
            <option :value="60">1 hora antes</option><option :value="120">2 horas antes</option><option :value="180">3 horas antes</option>
            <option :value="1440">1 día antes</option><option :value="2880">2 días antes</option>
            <option v-if="![60, 120, 180, 1440, 2880].includes(f.recordatorio_min)" :value="f.recordatorio_min">{{ f.recordatorio_min }} minutos antes</option>
          </select></label>
        <label class="field"><span>Recordatorio a las clientas</span>
          <select v-model.number="f.recordar_clientes"><option :value="0">No</option><option :value="1">Sí, si tienen email cargado</option></select>
          <span>Mail el día anterior, desde la cuenta de Google del salón.</span></label>
      </div>
    </div>
    <div class="row" style="margin-bottom:16px"><button class="btn primary" @click="guardar">Guardar cambios</button></div>
    <div class="card"><h2>Exportar</h2><p class="hint">Descargá precios, recetas, productos y gastos fijos en una planilla.</p>
      <button class="btn" @click="exportar">Exportar a Excel</button></div>
  </template>
</template>
