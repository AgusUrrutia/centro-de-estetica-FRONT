<script setup>
import { confirmar } from '../lib/dialogo';
// Gastos fijos mensuales (presupuesto) + gastos reales pagados.
import { ref, computed, onMounted } from 'vue';
import { useSesion } from '../stores/sesion';
import { get, post, put, del, qs } from '../lib/api';
import { intentar } from '../lib/ui';
import { fmt, num, hoy, primeroDeMes, fechaLarga, MEDIOS_PAGO, medioPago } from '../lib/formato';
import Modal from '../components/Modal.vue';

const fijos = ref([]);
const proy = ref(null);
const gastos = ref([]);
const desde = ref(primeroDeMes());
const hasta = ref(hoy());
const nuevoGasto = ref(null);

const s = useSesion();
const cargarFijos = async () => intentar(async () => {
  [fijos.value, proy.value] = await Promise.all([
    get('/gastos-fijos'),
    s.puede('reportes.ver') ? get('/reportes/proyeccion') : null, // "por atención" solo si puede ver la proyección
  ]);
});
const cargarGastos = async () => (gastos.value = (await intentar(() => get('/gastos' + qs({ desde: desde.value, hasta: hasta.value, limit: 1000 })))) || []);
onMounted(() => { cargarFijos(); cargarGastos(); });

const totalFijos = computed(() => fijos.value.reduce((a, f) => a + (+f.monto || 0), 0));
const totalGastos = computed(() => gastos.value.reduce((a, g) => a + (+g.monto || 0), 0));

async function guardar(f, campo, e) {
  const v = campo === 'monto' ? Math.max(0, parseFloat(e.target.value) || 0) : e.target.value;
  if (await intentar(() => put(`/gastos-fijos/${f.id}`, { [campo]: v }))) cargarFijos();
}
async function agregar() { if (await intentar(() => post('/gastos-fijos', { categoria: 'Otro', monto: 0 }))) cargarFijos(); }
async function quitar(f) {
  if (!(await confirmar(`¿Quitar "${f.categoria}"?`, { peligro: true }))) return;
  if (await intentar(() => del(`/gastos-fijos/${f.id}`))) cargarFijos();
}

function abrirGasto(f) {
  nuevoGasto.value = { fecha: hoy(), categoria: f?.categoria || '', detalle: f?.detalle || '', monto: f?.monto || 0, medio_pago: 'efectivo', gasto_fijo_id: f?.id ?? null };
}
async function guardarGasto() {
  if (await intentar(() => post('/gastos', nuevoGasto.value), 'Gasto registrado')) { nuevoGasto.value = null; cargarGastos(); }
}
async function quitarGasto(g) {
  if (!(await confirmar('¿Eliminar este gasto?', { peligro: true }))) return;
  if (await intentar(() => del(`/gastos/${g.id}`))) cargarGastos();
}
</script>

<template>
  <div class="card">
    <div class="row"><div><h2>Gastos fijos mensuales</h2>
      <p class="hint">Se reparten entre las atenciones estimadas del mes ({{ num(proy?.atenciones_mes, 0) }}) y se suman al costo de cada tratamiento.</p></div>
      <div class="spacer"></div><button class="btn primary noprint" @click="agregar">+ Gasto fijo</button></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Categoría</th><th>Detalle</th><th class="num">Costo mensual</th><th>Observaciones</th><th></th></tr></thead>
      <tbody><tr v-for="f in fijos" :key="f.id">
        <td><input class="t" :value="f.categoria" @change="guardar(f, 'categoria', $event)"></td>
        <td><input class="t" :value="f.detalle" placeholder="Detalle" @change="guardar(f, 'detalle', $event)"></td>
        <td class="num"><input class="n" type="number" min="0" step="1000" :value="f.monto || ''" placeholder="0" @change="guardar(f, 'monto', $event)"></td>
        <td><input class="t" :value="f.observaciones" placeholder="Observaciones" @change="guardar(f, 'observaciones', $event)"></td>
        <td class="row" style="flex-wrap:nowrap"><button class="btn" title="Registrar el pago de este mes" @click="abrirGasto(f)">Pagado</button><button class="icon" @click="quitar(f)">✕</button></td>
      </tr></tbody>
      <tfoot><tr><td colspan="2">Total mensual</td><td class="num">{{ fmt(totalFijos) }}</td><td colspan="2">= {{ fmt(proy?.fijo_por_atencion) }} por atención</td></tr></tfoot>
    </table></div>
  </div>

  <div class="card">
    <div class="row"><div><h2>Gastos pagados</h2><p class="hint">Lo que efectivamente se pagó (incluye las compras de insumos).</p></div>
      <div class="spacer"></div>
      <label class="row" style="gap:4px">Desde <input v-model="desde" type="date" @change="cargarGastos"></label>
      <label class="row" style="gap:4px">Hasta <input v-model="hasta" type="date" @change="cargarGastos"></label>
      <button class="btn primary" @click="abrirGasto(null)">+ Gasto</button></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Fecha</th><th>Categoría</th><th>Detalle</th><th>Pago</th><th class="num">Monto</th><th></th></tr></thead>
      <tbody>
        <tr v-for="g in gastos" :key="g.id"><td>{{ fechaLarga(g.fecha) }}</td><td>{{ g.categoria }}</td><td>{{ g.detalle }}</td><td>{{ medioPago(g.medio_pago) }}</td>
          <td class="num">{{ fmt(g.monto) }}</td><td><button v-if="!g.compra_id" class="icon" @click="quitarGasto(g)">✕</button></td></tr>
        <tr v-if="!gastos.length"><td colspan="6" class="hint">No hay gastos en el período.</td></tr>
      </tbody>
      <tfoot><tr><td colspan="4">Total</td><td class="num">{{ fmt(totalGastos) }}</td><td></td></tr></tfoot>
    </table></div>
  </div>

  <Modal v-if="nuevoGasto" titulo="Registrar gasto" @cerrar="nuevoGasto = null">
    <div class="grid">
      <label class="field"><span>Fecha</span><input v-model="nuevoGasto.fecha" type="date"></label>
      <label class="field"><span>Categoría</span><input v-model="nuevoGasto.categoria"></label>
      <label class="field"><span>Monto $</span><input v-model.number="nuevoGasto.monto" type="number" min="0" step="100"></label>
      <label class="field"><span>Medio de pago</span><select v-model="nuevoGasto.medio_pago"><option v-for="[k, t] in MEDIOS_PAGO" :key="k" :value="k">{{ t }}</option></select></label>
    </div>
    <label class="field" style="margin-top:10px"><span>Detalle</span><input v-model="nuevoGasto.detalle"></label>
    <template #acciones><button class="btn" @click="nuevoGasto = null">Cancelar</button><button class="btn primary" @click="guardarGasto">Guardar</button></template>
  </Modal>
</template>
