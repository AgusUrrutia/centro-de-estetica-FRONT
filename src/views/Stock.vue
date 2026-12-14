<script setup>
// Stock de insumos: cuánto hay, cuánto alcanza, movimientos de cada producto y ajuste por recuento físico.
import { ref, computed, onMounted } from 'vue';
import { useSesion } from '../stores/sesion';
import { get, post, qs } from '../lib/api';
import { intentar } from '../lib/ui';
import { num, porCategoria, fechaCorta } from '../lib/formato';
import Modal from '../components/Modal.vue';

const s = useSesion();
const productos = ref([]);
const buscar = ref('');
const soloMinimo = ref(false);
const movs = ref(null);     // { producto, lista }
const ajuste = ref(null);   // { producto, stock_real, motivo }

const cargar = async () => (productos.value = (await intentar(() => get('/productos'))) || []);
onMounted(cargar);

const grupos = computed(() => {
  const q = buscar.value.toLowerCase();
  return porCategoria(productos.value.filter((p) => (!soloMinimo.value || p.bajo_minimo) && (!q || `${p.nombre} ${p.categoria}`.toLowerCase().includes(q))));
});
const claseAlcanza = (sem) => (sem == null ? 'muted' : sem <= 1 ? 'bad' : sem <= 4 ? 'warn' : 'ok');

async function verMovimientos(p) {
  const lista = await intentar(() => get('/stock/movimientos' + qs({ producto_id: p.id, limit: 100 })));
  if (lista) movs.value = { producto: p, lista };
}
async function guardarAjuste() {
  const a = ajuste.value;
  if (await intentar(() => post('/stock/ajuste', { producto_id: a.producto.id, stock_real: +a.stock_real, motivo: a.motivo || null }), 'Stock ajustado')) {
    ajuste.value = null;
    cargar();
  }
}
const TIPOS = { inicial: 'muted', compra: 'ok', consumo: 'ind', merma: 'warn', ajuste: 'combo' };
</script>

<template>
  <div class="card">
    <div class="row">
      <div><h2>Stock</h2><p class="hint">Stock en envases. "Alcanza" = semanas según el consumo estimado de los tratamientos. Tocá un producto para ver sus movimientos.</p></div>
      <div class="spacer"></div>
      <input v-model="buscar" placeholder="Buscar…">
      <label class="row" style="gap:4px"><input v-model="soloMinimo" type="checkbox"> Solo en mínimo</label>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>Producto</th><th class="num">Stock</th><th class="num">En unidades</th><th class="num">Mínimo</th><th class="num">Alcanza</th><th></th></tr></thead>
      <tbody>
        <template v-for="[cat, lista] in grupos" :key="cat">
          <tr class="group"><td colspan="6">{{ cat }}</td></tr>
          <tr v-for="p in lista" :key="p.id" class="clic" @click="verMovimientos(p)">
            <td>{{ p.nombre }}<br><small style="color:var(--muted)">{{ p.presentacion }} de {{ num(p.contenido) }} {{ p.medida }}</small></td>
            <td class="num"><b :style="{ color: p.stock < 0 ? 'var(--bad)' : '' }">{{ num(p.stock, 2) }}</b> <span v-if="p.bajo_minimo" class="pill warn">mínimo</span></td>
            <td class="num">{{ num(p.stock_unidades, 1) }} {{ p.medida }}</td>
            <td class="num">{{ num(p.stock_minimo, 2) }}</td>
            <td class="num"><span class="pill" :class="claseAlcanza(p.semanas_alcanza)">{{ p.semanas_alcanza == null ? 'sin uso' : num(p.semanas_alcanza) + ' sem.' }}</span></td>
            <td><button v-if="s.puede('stock.ajustar')" class="btn" @click.stop="ajuste = { producto: p, stock_real: p.stock, motivo: '' }">Ajustar</button></td>
          </tr>
        </template>
      </tbody>
    </table></div>
  </div>

  <Modal v-if="ajuste" :titulo="`Ajustar stock: ${ajuste.producto.nombre}`" @cerrar="ajuste = null">
    <p class="hint">Cargá lo que contaste físicamente. La diferencia queda registrada como ajuste.</p>
    <div class="grid">
      <label class="field"><span>Stock real ({{ ajuste.producto.presentacion.toLowerCase() }}, admite decimales)</span><input v-model="ajuste.stock_real" type="number" min="0" step="0.1"></label>
      <label class="field"><span>Motivo</span><input v-model="ajuste.motivo" placeholder="Recuento físico"></label>
    </div>
    <template #acciones><button class="btn" @click="ajuste = null">Cancelar</button><button class="btn primary" @click="guardarAjuste">Guardar</button></template>
  </Modal>

  <Modal v-if="movs" :titulo="`Movimientos: ${movs.producto.nombre}`" ancho @cerrar="movs = null">
    <div class="table-wrap"><table>
      <thead><tr><th>Fecha</th><th>Tipo</th><th class="num">Cantidad</th><th class="num">Envases</th><th class="num">Stock</th><th>Usuario</th><th>Detalle</th></tr></thead>
      <tbody><tr v-for="m in movs.lista" :key="m.id">
        <td>{{ fechaCorta(m.fecha) }}</td><td><span class="pill" :class="TIPOS[m.tipo]">{{ m.tipo }}</span></td>
        <td class="num">{{ num(m.cantidad, 2) }} {{ m.medida }}</td><td class="num">{{ num(m.envases, 3) }}</td>
        <td class="num">{{ num(m.stock_resultante, 2) }}</td><td>{{ m.usuario }}</td><td>{{ m.motivo }}</td>
      </tr></tbody>
    </table></div>
  </Modal>
</template>
