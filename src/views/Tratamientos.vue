<script setup>
import { confirmar, pedir, pedirTexto } from '../lib/dialogo';
// Editor de tratamientos y combos (pestaña "Tratamientos" del index.html original).
// Cada cambio se guarda en la API y se recarga la lista: el costo fijo por atención depende de todos los tratamientos.
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSesion } from '../stores/sesion';
import { get, post, put, del } from '../lib/api';
import { intentar, toast } from '../lib/ui';
import { fmt, num, pct, singular, porCategoria, MEDIDAS } from '../lib/formato';
import Pill from '../components/Pill.vue';

const s = useSesion();
const route = useRoute();
const router = useRouter();
const tratamientos = ref([]);
const productos = ref([]);
const categorias = ref([]);
const filtro = ref('');
const sel = ref(Number(route.query.id) || null);
const addProd = ref('');

async function recargar() {
  await intentar(async () => {
    [tratamientos.value, productos.value, categorias.value] = await Promise.all([get('/tratamientos'), get('/productos'), get('/categorias')]);
  });
  if (!sel.value || !t.value) sel.value = tratamientos.value[0]?.id ?? null;
}
onMounted(recargar);
watch(sel, (id) => router.replace({ query: id ? { id } : {} }));

const t = computed(() => tratamientos.value.find((x) => x.id === sel.value));
const prod = (id) => productos.value.find((p) => p.id === id);
const trat = (id) => tratamientos.value.find((x) => x.id === id);
const sm = computed(() => s.semanasMes);

const grupos = computed(() => {
  const q = filtro.value.toLowerCase();
  return porCategoria(tratamientos.value.filter((x) => !q || `${x.nombre} ${x.categoria}`.toLowerCase().includes(q)));
});
const gruposProductos = computed(() => porCategoria(productos.value));
const individuales = computed(() => tratamientos.value.filter((x) => x.tipo === 'individual'));
const filas = computed(() => (t.value?.items || []).map((it, ix) => {
  const p = prod(it.producto_id);
  return p ? { ix, p, cantidad: it.cantidad, costo: it.cantidad * p.costo_unidad } : null;
}).filter(Boolean));
const propios = computed(() => filas.value.reduce((a, f) => a + f.costo, 0));
const sumaPrecios = computed(() => t.value?.precio_por_separado || 0);

async function guardar(cambios) {
  if (await intentar(() => put(`/tratamientos/${t.value.id}`, cambios))) await recargar();
}
const valNum = (e) => Math.max(0, parseFloat(e.target.value) || 0);

function setCantidad(ix, e) {
  const items = t.value.items.map((it, i) => ({ ...it, cantidad: i === ix ? valNum(e) : it.cantidad }));
  guardar({ items });
}
function quitarItem(ix) { guardar({ items: t.value.items.filter((_, i) => i !== ix) }); }
function toggleIncluye(id) {
  const inc = t.value.incluye.includes(id) ? t.value.incluye.filter((x) => x !== id) : [...t.value.incluye, id];
  guardar({ incluye: inc });
}

async function cambiarCategoria(e) {
  let id = e.target.value;
  if (id === '__nueva') {
    const nombre = await pedirTexto('Categoría nueva', 'Nombre');
    if (!nombre) { e.target.value = t.value.categoria_id ?? ''; return; }
    const c = await intentar(() => post('/categorias', { nombre }));
    if (!c) return;
    id = c.id;
  }
  guardar({ categoria_id: id ? Number(id) : null });
}

async function nuevoProducto(categoriaId) {
  const d = await pedir('Producto nuevo', [
    { nombre: 'nombre', label: 'Nombre del producto' },
    { nombre: 'costo', label: '¿Cuánto cuesta el envase? ($)', tipo: 'number', valor: 0 },
    { nombre: 'medida', label: '¿En qué se mide lo que rinde?', valor: 'usos', opciones: MEDIDAS },
    { nombre: 'contenido', label: '¿Cuánto trae o rinde un envase?', tipo: 'number', valor: 20 },
  ], { ok: 'Crear' });
  const nombre = d?.nombre?.trim(); if (!nombre) return null;
  const costo = d.costo || 0, medida = d.medida || 'usos', contenido = d.contenido || 1;
  return intentar(() => post('/productos', { categoria_id: categoriaId, nombre, costo, medida, contenido, stock: 1 }));
}
async function agregarProducto() {
  let pid = addProd.value;
  addProd.value = '';
  if (!pid) return;
  if (pid === '__new') {
    const p = await nuevoProducto(t.value.categoria_id);
    if (!p) return;
    pid = p.id;
  }
  pid = Number(pid);
  if (t.value.items.some((i) => i.producto_id === pid)) return toast('Ese producto ya está cargado: cambiale la cantidad');
  guardar({ items: [...t.value.items, { producto_id: pid, cantidad: 1 }] });
}

async function nuevoTrat(tipo) {
  const nombre = await pedirTexto(tipo === 'combo' ? 'Combo nuevo' : 'Tratamiento nuevo', 'Nombre');
  if (!nombre) return;
  const n = await intentar(() => post('/tratamientos', { nombre, tipo, categoria_id: t.value?.categoria_id ?? null }));
  if (n) { filtro.value = ''; sel.value = n.id; await recargar(); }
}
async function duplicar() {
  const n = await intentar(() => post(`/tratamientos/${t.value.id}/duplicar`));
  if (n) { sel.value = n.id; await recargar(); }
}
async function eliminar() {
  if (!(await confirmar(`¿Eliminar "${t.value.nombre}"?`, { peligro: true }))) return;
  if (await intentar(() => del(`/tratamientos/${t.value.id}`), 'Tratamiento eliminado')) { sel.value = null; await recargar(); }
}
</script>

<template>
  <div class="split">
    <div class="card list">
      <div class="row"><input v-model="filtro" class="w" placeholder="Buscar tratamiento…" style="flex:1"></div>
      <div class="row" style="margin-top:8px">
        <button class="btn primary" @click="nuevoTrat('individual')">+ Individual</button>
        <button class="btn" @click="nuevoTrat('combo')">+ Combo</button>
      </div>
      <template v-for="[cat, lista] in grupos" :key="cat">
        <div class="cat">{{ cat }}</div>
        <div v-for="x in lista" :key="x.id" class="item" :class="{ sel: x.id === sel }" @click="sel = x.id">
          <div><div>{{ x.nombre }}</div><small>{{ x.tipo === 'combo' ? 'Combo · ' : '' }}{{ x.precio ? fmt(x.precio) : 'sin precio' }}</small></div>
          <Pill :margen="x.calculo.margen" />
        </div>
      </template>
      <p v-if="!grupos.length" class="hint" style="margin-top:12px">No hay resultados.</p>
    </div>

    <div>
      <div v-if="!t" class="card empty">Elegí un tratamiento de la lista o creá uno nuevo.</div>
      <div v-else class="card" :key="t.id">
        <div class="row">
          <div class="seg">
            <button :class="{ on: t.tipo === 'individual' }" @click="t.tipo !== 'individual' && guardar({ tipo: 'individual' })">Individual</button>
            <button :class="{ on: t.tipo === 'combo' }" @click="t.tipo !== 'combo' && guardar({ tipo: 'combo' })">Combo</button>
          </div>
          <div class="spacer"></div>
          <button class="btn" @click="duplicar">Duplicar</button>
          <button class="btn danger" @click="eliminar">Eliminar</button>
        </div>
        <div class="grid" style="margin-top:14px">
          <label class="field" style="grid-column:span 2"><span>Nombre</span><input class="w" :value="t.nombre" @change="guardar({ nombre: $event.target.value })"></label>
          <label class="field"><span>Categoría</span>
            <select class="w" :value="t.categoria_id ?? ''" @change="cambiarCategoria">
              <option value="">Sin categoría</option>
              <option v-for="c in categorias" :key="c.id" :value="c.id">{{ c.nombre }}</option>
              <option value="__nueva">➕ Nueva categoría…</option>
            </select></label>
          <label class="field"><span>Atenciones por semana</span><input class="w" type="number" min="0" step="1" :value="t.por_semana" @change="guardar({ por_semana: valNum($event) })"></label>
          <label class="field"><span>Duración del turno (min)</span><input class="w" type="number" min="0" step="5" :value="t.duracion_min || ''" placeholder="60" @change="guardar({ duracion_min: valNum($event) || null })"></label>
        </div>

        <template v-if="t.tipo === 'combo'">
          <h3>Tratamientos que incluye el combo</h3>
          <p class="hint">Tocá para agregar o quitar. Los productos de cada uno se suman automáticamente.</p>
          <div class="chips">
            <button v-for="x in individuales" :key="x.id" :class="{ on: t.incluye.includes(x.id) }" @click="toggleIncluye(x.id)">
              {{ x.nombre }} <small>{{ fmt(x.calculo.insumos) }}</small></button>
          </div>
          <template v-if="t.incluye.length">
            <div class="table-wrap" style="margin-top:10px"><table>
              <thead><tr><th>Incluido</th><th class="num">Costo insumos</th><th class="num">Precio individual</th></tr></thead>
              <tbody><tr v-for="id in t.incluye" :key="id"><td>{{ trat(id)?.nombre }}</td><td class="num">{{ fmt(trat(id)?.calculo.insumos) }}</td><td class="num">{{ trat(id)?.precio ? fmt(trat(id).precio) : '—' }}</td></tr></tbody>
              <tfoot><tr><td>Si se hicieran por separado</td><td class="num">{{ fmt(t.incluye.reduce((a, id) => a + (trat(id)?.calculo.insumos || 0), 0)) }}</td><td class="num">{{ sumaPrecios ? fmt(sumaPrecios) : '—' }}</td></tr></tfoot>
            </table></div>
            <p v-if="t.descuento_combo_pct != null" class="hint" style="margin-top:8px">El combo tiene un <b>{{ pct(Math.abs(t.descuento_combo_pct)) }}</b> de {{ t.descuento_combo_pct >= 0 ? 'descuento' : 'recargo' }} respecto de pagar cada uno por separado.</p>
          </template>
          <h3>Productos adicionales del combo (opcional)</h3>
        </template>
        <template v-else>
          <h3>Productos que usa por atención</h3>
          <p class="hint">Agregá cada producto y cuánto se usa en una atención. El costo se calcula con el precio y el rendimiento del envase.</p>
        </template>

        <div class="table-wrap"><table>
          <thead><tr><th>Producto</th><th class="num">Cantidad</th><th class="num">Costo x unidad</th><th class="num">Costo x atención</th><th class="num">Semana</th><th class="num">Quincena</th><th class="num">Mes</th><th></th></tr></thead>
          <tbody>
            <tr v-for="f in filas" :key="f.p.id">
              <td>{{ f.p.nombre }}<br><small style="color:var(--muted)">{{ f.p.presentacion }} de {{ num(f.p.contenido) }} {{ f.p.medida }} · {{ fmt(f.p.costo) }}</small></td>
              <td class="num"><input class="s" type="number" min="0" step="0.1" :value="f.cantidad" @change="setCantidad(f.ix, $event)"> {{ f.p.medida }}</td>
              <td class="num">{{ fmt(f.p.costo_unidad) }}</td>
              <td class="num"><b>{{ fmt(f.costo) }}</b></td>
              <td class="num">{{ fmt(f.costo * t.por_semana) }}</td>
              <td class="num">{{ fmt(f.costo * t.por_semana * 2) }}</td>
              <td class="num">{{ fmt(f.costo * t.por_semana * sm) }}</td>
              <td><button class="icon" title="Quitar" @click="quitarItem(f.ix)">✕</button></td>
            </tr>
            <tr v-if="!filas.length"><td colspan="8" class="hint" style="padding:12px 8px">Todavía no hay productos cargados.</td></tr>
          </tbody>
          <tfoot v-if="filas.length"><tr><td colspan="3">Subtotal productos</td><td class="num">{{ fmt(propios) }}</td><td class="num">{{ fmt(propios * t.por_semana) }}</td><td class="num">{{ fmt(propios * t.por_semana * 2) }}</td><td class="num">{{ fmt(propios * t.por_semana * sm) }}</td><td></td></tr></tfoot>
        </table></div>
        <div class="row" style="margin-top:10px">
          <select v-model="addProd" style="max-width:420px" @change="agregarProducto">
            <option value="">+ Agregar producto…</option>
            <optgroup v-for="[cat, lista] in gruposProductos" :key="cat" :label="cat">
              <option v-for="p in lista" :key="p.id" :value="p.id">{{ p.nombre }} ({{ fmt(p.costo_unidad) }} / {{ singular(p.medida) }})</option>
            </optgroup>
            <option value="__new">➕ Crear producto nuevo…</option>
          </select>
          <label class="row" style="gap:6px">Otros costos por atención $ <input class="n" type="number" min="0" step="100" :value="t.extra || 0" title="Descartables, comisión fija, etc." @change="guardar({ extra: valNum($event) })"></label>
        </div>

        <h3>Precio</h3>
        <div class="grid">
          <label class="field"><span>Precio que cobrás</span><input class="w" type="number" min="0" step="100" :value="t.precio || ''" placeholder="Cargá el precio" @change="guardar({ precio: valNum($event) })"></label>
          <div class="field"><span>Sugerido (margen {{ s.margenObjetivo }}%)</span><div class="row"><b style="font-size:16px">{{ fmt(t.calculo.sugerido) }}</b><button class="btn" @click="guardar({ precio: t.calculo.sugerido })">Usar</button></div></div>
        </div>
        <div class="totals">
          <div><span>Insumos por atención</span><b>{{ fmt(t.calculo.insumos) }}</b></div>
          <div><span>Gastos fijos por atención</span><b>{{ fmt(t.calculo.fijo) }}</b></div>
          <div><span>Costo total</span><b>{{ fmt(t.calculo.total) }}</b></div>
          <div><span>Ganancia por atención</span><b :style="{ color: t.calculo.ganancia == null ? 'inherit' : t.calculo.ganancia < 0 ? 'var(--bad)' : 'var(--ok)' }">{{ t.calculo.ganancia == null ? '—' : fmt(t.calculo.ganancia) }}</b></div>
          <div><span>Margen</span><b><Pill :margen="t.calculo.margen" /></b></div>
        </div>
        <div class="totals">
          <div><span>Gasto en insumos / semana</span><b>{{ fmt(t.calculo.insumos * t.por_semana) }}</b></div>
          <div><span>Gasto en insumos / quincena</span><b>{{ fmt(t.calculo.insumos * t.por_semana * 2) }}</b></div>
          <div><span>Gasto en insumos / mes</span><b>{{ fmt(t.calculo.insumos * t.por_semana * sm) }}</b></div>
          <div><span>Ingreso estimado / mes</span><b>{{ fmt((t.precio || 0) * t.por_semana * sm) }}</b></div>
        </div>
      </div>
    </div>
  </div>
</template>
