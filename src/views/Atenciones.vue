<script setup>
import { pedir } from '../lib/dialogo';
// Historial de atenciones. Sin permiso "ver_todas" la API devuelve solo las propias.
import { ref, computed, onMounted } from 'vue';
import { useSesion } from '../stores/sesion';
import { get, post, qs } from '../lib/api';
import { intentar } from '../lib/ui';
import { fmt, num, hoy, haceDias, fechaLarga, medioPago } from '../lib/formato';
import Modal from '../components/Modal.vue';

const s = useSesion();
const desde = ref(haceDias(6));
const hasta = ref(hoy());
const usuarioId = ref('');
const lista = ref([]);
const empleados = ref([]);
const detalle = ref(null);

const cargar = async () => (lista.value = (await intentar(() => get('/atenciones' + qs({ desde: desde.value, hasta: hasta.value, usuario_id: usuarioId.value, limit: 1000 })))) || []);
onMounted(async () => {
  if (s.puede('usuarios.gestionar')) empleados.value = (await intentar(() => get('/usuarios'))) || [];
  cargar();
});

const validas = computed(() => lista.value.filter((a) => a.estado === 'registrada'));
const total = (k) => validas.value.reduce((a, x) => a + (+x[k] || 0), 0);

async function abrir(a) { detalle.value = await intentar(() => get(`/atenciones/${a.id}`)); }
async function anular() {
  const r = await pedir('Anular atención', [{ nombre: 'motivo', label: 'Motivo (el material vuelve al stock)' }], { ok: 'Anular', peligro: true });
  if (!r) return;
  const motivo = r.motivo;
  if (await intentar(() => post(`/atenciones/${detalle.value.id}/anular`, { motivo }), 'Atención anulada')) { detalle.value = null; cargar(); }
}
</script>

<template>
  <div class="card">
    <div class="row">
      <h2>Atenciones</h2><div class="spacer"></div>
      <label class="row" style="gap:4px">Desde <input v-model="desde" type="date" @change="cargar"></label>
      <label class="row" style="gap:4px">Hasta <input v-model="hasta" type="date" @change="cargar"></label>
      <select v-if="empleados.length" v-model="usuarioId" @change="cargar"><option value="">Todas las empleadas</option>
        <option v-for="u in empleados" :key="u.id" :value="u.id">{{ u.nombre }} {{ u.apellido || '' }}</option></select>
    </div>
    <div class="totals">
      <div><span>Atenciones</span><b>{{ validas.length }}</b></div>
      <div><span>Cobrado</span><b>{{ fmt(total('precio_cobrado')) }}</b></div>
      <div><span>Comisiones</span><b>{{ fmt(total('comision_monto')) }}</b></div>
      <div v-if="s.puede('costos.ver')"><span>Insumos</span><b>{{ fmt(total('costo_insumos')) }}</b></div>
    </div>
    <div class="table-wrap" style="margin-top:12px"><table>
      <thead><tr><th>Fecha</th><th>Tratamiento</th><th>Atendió</th><th>Cliente</th><th>Pago</th><th class="num">Cobrado</th><th class="num">Comisión</th><th v-if="s.puede('costos.ver')" class="num">Insumos</th><th></th></tr></thead>
      <tbody>
        <tr v-for="a in lista" :key="a.id" class="clic" :class="{ anulada: a.estado === 'anulada' }" @click="abrir(a)">
          <td>{{ fechaLarga(a.fecha) }}</td><td>{{ a.tratamiento }}</td><td>{{ a.empleado }}</td><td>{{ a.cliente || '—' }}</td>
          <td>{{ medioPago(a.medio_pago) }}</td><td class="num">{{ fmt(a.precio_cobrado) }}</td><td class="num">{{ fmt(a.comision_monto) }}</td>
          <td v-if="s.puede('costos.ver')" class="num">{{ fmt(a.costo_insumos) }}</td>
          <td><span v-if="a.estado === 'anulada'" class="pill bad">anulada</span></td>
        </tr>
        <tr v-if="!lista.length"><td colspan="9" class="hint">No hay atenciones en el período.</td></tr>
      </tbody>
    </table></div>
  </div>

  <Modal v-if="detalle" :titulo="`Atención #${detalle.id}: ${detalle.tratamiento}`" @cerrar="detalle = null">
    <p class="hint">{{ fechaLarga(detalle.fecha) }} · {{ detalle.empleado }}{{ detalle.cliente ? ' · ' + detalle.cliente : '' }}</p>
    <div class="totals">
      <div><span>Precio de lista</span><b>{{ fmt(detalle.precio_lista) }}</b></div>
      <div><span>Cobrado</span><b>{{ fmt(detalle.precio_cobrado) }}</b></div>
      <div><span>Medio de pago</span><b>{{ medioPago(detalle.medio_pago) }}</b></div>
      <div><span>Comisión</span><b>{{ fmt(detalle.comision_monto) }}</b></div>
    </div>
    <h3>Material usado</h3>
    <table><tbody><tr v-for="p in detalle.productos" :key="p.producto_id"><td>{{ p.nombre }}</td><td class="num">{{ num(p.cantidad, 2) }} {{ p.medida }}</td>
      <td v-if="p.costo_unitario != null" class="num">{{ fmt(p.cantidad * p.costo_unitario) }}</td></tr></tbody></table>
    <p v-if="detalle.notas" class="hint" style="margin-top:10px">Notas: {{ detalle.notas }}</p>
    <div v-if="detalle.estado === 'anulada'" class="error">Anulada el {{ fechaLarga(detalle.anulada_en) }}</div>
    <template #acciones>
      <button v-if="detalle.estado === 'registrada' && s.puede('atenciones.anular')" class="btn danger" @click="anular">Anular</button>
      <button class="btn" @click="detalle = null">Cerrar</button>
    </template>
  </Modal>
</template>
