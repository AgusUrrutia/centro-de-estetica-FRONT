<script setup>
import { confirmar } from '../lib/dialogo';
// Productos e insumos (pestaña "Productos y stock" del original). El stock se cambia desde Stock (ajuste) o Compras.
import { ref, computed, onMounted } from 'vue';
import { useSesion } from '../stores/sesion';
import { get, post, put, del } from '../lib/api';
import { intentar } from '../lib/ui';
import { fmt, num, singular, porCategoria, MEDIDAS } from '../lib/formato';
import Modal from '../components/Modal.vue';

const s = useSesion();
const productos = ref([]);
const categorias = ref([]);
const ajPct = ref(10);
const nuevo = ref(null);

const cargar = async () => intentar(async () => {
  [productos.value, categorias.value] = await Promise.all([get('/productos'), get('/categorias')]);
});
onMounted(cargar);
const grupos = computed(() => porCategoria(productos.value));
const claseAlcanza = (sem) => (sem == null ? 'muted' : sem <= 1 ? 'bad' : sem <= 4 ? 'warn' : 'ok');

const NUM = new Set(['contenido', 'costo', 'stock_minimo']);
async function guardar(p, campo, e) {
  let v = e.target.value;
  if (NUM.has(campo)) v = Math.max(0, parseFloat(v) || 0);
  if (campo === 'contenido' && !v) v = 1;
  if (campo === 'categoria_id') v = v ? Number(v) : null;
  if (await intentar(() => put(`/productos/${p.id}`, { [campo]: v }))) cargar();
}
async function eliminar(p) {
  const msg = p.usado_en ? `Este producto se usa en ${p.usado_en} tratamiento(s). ¿Eliminarlo igual?` : '¿Eliminar este producto?';
  if (!(await confirmar(msg, { peligro: true }))) return;
  if (await intentar(() => del(`/productos/${p.id}`), 'Producto eliminado')) cargar();
}
async function ajustarCostos() {
  if (!(await confirmar(`¿Aumentar ${ajPct.value}% el costo de todos los productos?`))) return;
  if (await intentar(() => post('/productos/ajustar-costos', { porcentaje: +ajPct.value }), 'Costos actualizados')) cargar();
}
function abrirNuevo() {
  nuevo.value = { categoria_id: categorias.value[0]?.id ?? null, nombre: '', presentacion: 'Unidad', contenido: 20, medida: 'usos', costo: 0, stock: 1, stock_minimo: 0, observaciones: '' };
}
async function crear() {
  if (await intentar(() => post('/productos', nuevo.value), 'Producto creado')) { nuevo.value = null; cargar(); }
}
</script>

<template>
  <div class="card">
    <div class="row"><div><h2>Productos</h2>
      <p class="hint">"Rinde" = cuánto trae o rinde un envase (ej.: 100 tips, 30 usos, 500 ml). Costo por unidad = costo del envase ÷ rinde. "Alcanza" = stock según el consumo semanal de los tratamientos. El stock se modifica desde <RouterLink to="/stock">Stock</RouterLink> o <RouterLink to="/compras">Compras</RouterLink>.</p></div>
      <div class="spacer"></div>
      <div class="row noprint"><input v-model="ajPct" class="s" type="number"> <button class="btn" @click="ajustarCostos">Aumentar todos los costos %</button>
        <button class="btn primary" @click="abrirNuevo">+ Producto</button></div>
    </div>
    <datalist id="medidas"><option v-for="m in MEDIDAS" :key="m" :value="m" /></datalist>
    <div class="table-wrap"><table>
      <thead><tr><th>Producto</th><th>Presentación</th><th class="num">Rinde</th><th>Medida</th><th class="num">Costo envase</th><th class="num">Costo x unidad</th><th class="num">Stock</th><th class="num">Mínimo</th><th class="num">Alcanza</th><th>Observaciones</th><th>Categoría</th><th></th></tr></thead>
      <tbody>
        <template v-for="[cat, lista] in grupos" :key="cat">
          <tr class="group"><td colspan="12">{{ cat }}</td></tr>
          <tr v-for="p in lista" :key="p.id">
            <td><input class="t" :value="p.nombre" @change="guardar(p, 'nombre', $event)"><br><small style="color:var(--muted)">usado en {{ p.usado_en }} tratamiento{{ p.usado_en === 1 ? '' : 's' }}</small></td>
            <td><input style="width:80px" :value="p.presentacion" @change="guardar(p, 'presentacion', $event)"></td>
            <td class="num"><input class="s" type="number" min="0.01" step="any" :value="p.contenido" @change="guardar(p, 'contenido', $event)"></td>
            <td><input style="width:85px" :value="p.medida" list="medidas" @change="guardar(p, 'medida', $event)"></td>
            <td class="num"><input class="n" type="number" min="0" step="100" :value="p.costo" @change="guardar(p, 'costo', $event)"></td>
            <td class="num"><b>{{ fmt(p.costo_unidad) }}</b><br><small style="color:var(--muted)">por {{ singular(p.medida) }}</small></td>
            <td class="num">{{ num(p.stock, 2) }}</td>
            <td class="num"><input class="s" type="number" min="0" step="0.5" :value="p.stock_minimo" @change="guardar(p, 'stock_minimo', $event)"></td>
            <td class="num"><span class="pill" :class="claseAlcanza(p.semanas_alcanza)">{{ p.semanas_alcanza == null ? 'sin uso' : num(p.semanas_alcanza) + ' sem.' }}</span></td>
            <td><input style="width:180px" :value="p.observaciones" @change="guardar(p, 'observaciones', $event)"></td>
            <td><select style="width:130px" :value="p.categoria_id ?? ''" @change="guardar(p, 'categoria_id', $event)">
              <option value="">Sin categoría</option><option v-for="c in categorias" :key="c.id" :value="c.id">{{ c.nombre }}</option></select></td>
            <td><button class="icon" title="Eliminar" @click="eliminar(p)">✕</button></td>
          </tr>
        </template>
      </tbody>
    </table></div>
  </div>

  <Modal v-if="nuevo" titulo="Nuevo producto" @cerrar="nuevo = null">
    <div class="grid">
      <label class="field" style="grid-column:span 2"><span>Nombre</span><input v-model="nuevo.nombre"></label>
      <label class="field"><span>Categoría</span><select v-model="nuevo.categoria_id"><option :value="null">Sin categoría</option><option v-for="c in categorias" :key="c.id" :value="c.id">{{ c.nombre }}</option></select></label>
      <label class="field"><span>Presentación</span><input v-model="nuevo.presentacion" placeholder="Unidad, Caja, Kit…"></label>
      <label class="field"><span>Rinde (por envase)</span><input v-model.number="nuevo.contenido" type="number" min="0.01" step="any"></label>
      <label class="field"><span>Medida</span><input v-model="nuevo.medida" list="medidas"></label>
      <label class="field"><span>Costo del envase $</span><input v-model.number="nuevo.costo" type="number" min="0" step="100"></label>
      <label class="field"><span>Stock inicial (envases)</span><input v-model.number="nuevo.stock" type="number" min="0" step="1"></label>
      <label class="field"><span>Stock mínimo</span><input v-model.number="nuevo.stock_minimo" type="number" min="0" step="0.5"></label>
    </div>
    <label class="field" style="margin-top:10px"><span>Observaciones</span><input v-model="nuevo.observaciones" placeholder="PAO, vencimiento…"></label>
    <template #acciones><button class="btn" @click="nuevo = null">Cancelar</button><button class="btn primary" @click="crear">Crear</button></template>
  </Modal>
</template>
