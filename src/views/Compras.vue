<script setup>
// Compras de insumos: suman stock, actualizan el costo del envase y registran el gasto.
import { ref, computed, onMounted } from 'vue';
import { get, post, qs } from '../lib/api';
import { intentar } from '../lib/ui';
import { fmt, num, hoy, haceDias, fechaLarga, MEDIOS_PAGO, medioPago } from '../lib/formato';
import Modal from '../components/Modal.vue';

const compras = ref([]);
const productos = ref([]);
const desde = ref(haceDias(30));
const hasta = ref(hoy());
const nueva = ref(null);
const detalle = ref(null);

const cargar = async () => (compras.value = (await intentar(() => get('/compras' + qs({ desde: desde.value, hasta: hasta.value })))) || []);
onMounted(async () => {
  productos.value = (await intentar(() => get('/productos'))) || [];
  cargar();
});

const totalNueva = computed(() => nueva.value?.items.reduce((a, i) => a + (+i.envases || 0) * (+i.costo_envase || 0), 0) || 0);

function abrirNueva() {
  nueva.value = { fecha: hoy(), proveedor: '', medio_pago: 'efectivo', notas: '', items: [{ producto_id: '', envases: 1, costo_envase: 0 }] };
}
function alElegir(it) {
  const p = productos.value.find((x) => x.id === Number(it.producto_id));
  if (p) it.costo_envase = p.costo;
}
async function guardar() {
  const n = nueva.value;
  const items = n.items.filter((i) => i.producto_id && +i.envases > 0).map((i) => ({ producto_id: +i.producto_id, envases: +i.envases, costo_envase: +i.costo_envase || 0 }));
  if (await intentar(() => post('/compras', { ...n, items }), 'Compra registrada')) {
    nueva.value = null;
    productos.value = await get('/productos');
    cargar();
  }
}
async function abrir(c) { detalle.value = await intentar(() => get(`/compras/${c.id}`)); }
</script>

<template>
  <div class="card">
    <div class="row">
      <div><h2>Compras de insumos</h2><p class="hint">Al registrar una compra se suma el stock, se actualiza el costo del envase y se carga el gasto.</p></div>
      <div class="spacer"></div>
      <label class="row" style="gap:4px">Desde <input v-model="desde" type="date" @change="cargar"></label>
      <label class="row" style="gap:4px">Hasta <input v-model="hasta" type="date" @change="cargar"></label>
      <button class="btn primary" @click="abrirNueva">+ Compra</button>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>Fecha</th><th>Proveedor</th><th>Pago</th><th class="num">Total</th><th>Notas</th></tr></thead>
      <tbody>
        <tr v-for="c in compras" :key="c.id" class="clic" @click="abrir(c)">
          <td>{{ fechaLarga(c.fecha) }}</td><td>{{ c.proveedor || '—' }}</td><td>{{ medioPago(c.medio_pago) }}</td><td class="num">{{ fmt(c.total) }}</td><td>{{ c.notas }}</td>
        </tr>
        <tr v-if="!compras.length"><td colspan="5" class="hint">No hay compras en el período.</td></tr>
      </tbody>
    </table></div>
  </div>

  <Modal v-if="nueva" titulo="Nueva compra" ancho @cerrar="nueva = null">
    <div class="grid">
      <label class="field"><span>Fecha</span><input v-model="nueva.fecha" type="date"></label>
      <label class="field"><span>Proveedor</span><input v-model="nueva.proveedor"></label>
      <label class="field"><span>Medio de pago</span><select v-model="nueva.medio_pago"><option v-for="[k, t] in MEDIOS_PAGO" :key="k" :value="k">{{ t }}</option></select></label>
    </div>
    <div class="table-wrap" style="margin-top:12px"><table>
      <thead><tr><th>Producto</th><th class="num">Envases</th><th class="num">Costo por envase</th><th class="num">Subtotal</th><th></th></tr></thead>
      <tbody>
        <tr v-for="(it, i) in nueva.items" :key="i">
          <td><select v-model="it.producto_id" style="max-width:300px" @change="alElegir(it)"><option value="">Elegí…</option>
            <option v-for="p in productos" :key="p.id" :value="p.id">{{ p.nombre }} ({{ p.presentacion }})</option></select></td>
          <td class="num"><input v-model="it.envases" class="s" type="number" min="0" step="1"></td>
          <td class="num"><input v-model="it.costo_envase" class="n" type="number" min="0" step="100"></td>
          <td class="num">{{ fmt(it.envases * it.costo_envase) }}</td>
          <td><button class="icon" @click="nueva.items.splice(i, 1)">✕</button></td>
        </tr>
      </tbody>
      <tfoot><tr><td colspan="3">Total</td><td class="num">{{ fmt(totalNueva) }}</td><td></td></tr></tfoot>
    </table></div>
    <button class="btn" style="margin-top:8px" @click="nueva.items.push({ producto_id: '', envases: 1, costo_envase: 0 })">+ Producto</button>
    <label class="field" style="margin-top:10px"><span>Notas</span><input v-model="nueva.notas"></label>
    <template #acciones><button class="btn" @click="nueva = null">Cancelar</button><button class="btn primary" @click="guardar">Registrar compra</button></template>
  </Modal>

  <Modal v-if="detalle" :titulo="`Compra #${detalle.id}`" @cerrar="detalle = null">
    <p class="hint">{{ fechaLarga(detalle.fecha) }} · {{ detalle.proveedor || 'sin proveedor' }} · {{ detalle.usuario }}</p>
    <table><tbody><tr v-for="i in detalle.items" :key="i.id"><td>{{ i.producto }}</td><td class="num">{{ num(i.envases) }} × {{ fmt(i.costo_envase) }}</td><td class="num">{{ fmt(i.envases * i.costo_envase) }}</td></tr></tbody>
      <tfoot><tr><td colspan="2">Total</td><td class="num">{{ fmt(detalle.total) }}</td></tr></tfoot></table>
  </Modal>
</template>
