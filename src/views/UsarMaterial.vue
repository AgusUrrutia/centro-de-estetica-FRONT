<script setup>
// Consumo suelto ("abrí un alcohol nuevo") o merma (vencido, roto, derramado), fuera de una atención.
import { ref, computed, onMounted } from 'vue';
import { get, post, qs } from '../lib/api';
import { intentar } from '../lib/ui';
import { num, porCategoria, fechaCorta } from '../lib/formato';

const productos = ref([]);
const recientes = ref([]);
const buscar = ref('');
const p = ref(null);
const tipo = ref('consumo');
const unidad = ref('envases'); // 'envases' | 'cantidad' (en la medida del producto)
const cantidad = ref(1);
const motivo = ref('');

const cargar = async () => intentar(async () => {
  [productos.value, recientes.value] = await Promise.all([
    get('/productos'),
    get('/stock/movimientos' + qs({ limit: 100 })).then((l) => l.filter((m) => (m.tipo === 'consumo' && !m.atencion_id) || m.tipo === 'merma').slice(0, 15)),
  ]);
});
onMounted(cargar);

const grupos = computed(() => {
  const q = buscar.value.toLowerCase();
  return porCategoria(productos.value.filter((x) => !q || `${x.nombre} ${x.categoria}`.toLowerCase().includes(q)));
});

function elegir(x) { p.value = x; cantidad.value = 1; unidad.value = 'envases'; motivo.value = ''; }
async function guardar() {
  const body = { producto_id: p.value.id, motivo: motivo.value || null, [unidad.value]: +cantidad.value };
  if (await intentar(() => post(`/stock/${tipo.value}`, body), tipo.value === 'merma' ? 'Merma registrada' : 'Consumo registrado')) {
    p.value = null;
    cargar();
  }
}
</script>

<template>
  <div v-if="!p" class="card">
    <h2>¿Qué material usaste?</h2>
    <p class="hint">Para material que no corresponde a una atención: un envase nuevo que se abrió, algo vencido o roto.</p>
    <input v-model="buscar" class="w" placeholder="Buscar producto…" style="margin-bottom:8px">
    <template v-for="[cat, lista] in grupos" :key="cat">
      <div class="hint" style="margin:12px 0 6px;font-weight:650;color:var(--accent)">{{ cat }}</div>
      <div class="opciones">
        <button v-for="x in lista" :key="x.id" class="opcion" @click="elegir(x)">
          {{ x.nombre }}<small>Stock: {{ num(x.stock, 2) }} {{ x.presentacion.toLowerCase() }}</small>
        </button>
      </div>
    </template>
  </div>

  <div v-else class="card">
    <div class="row"><div><h2>{{ p.nombre }}</h2><p class="hint">{{ p.presentacion }} de {{ num(p.contenido) }} {{ p.medida }} · stock {{ num(p.stock, 2) }}</p></div>
      <div class="spacer"></div><button class="btn" @click="p = null">Cambiar</button></div>

    <div class="seg" style="margin:8px 0">
      <button :class="{ on: tipo === 'consumo' }" @click="tipo = 'consumo'">Lo usé</button>
      <button :class="{ on: tipo === 'merma' }" @click="tipo = 'merma'">Se venció / rompió</button>
    </div>
    <div class="grid" style="margin-top:8px">
      <label class="field"><span>Cantidad</span><input v-model="cantidad" type="number" min="0" step="0.1" inputmode="decimal"></label>
      <label class="field"><span>Medida</span>
        <select v-model="unidad">
          <option value="envases">{{ p.presentacion }} (envase completo)</option>
          <option value="cantidad">{{ p.medida }}</option>
        </select></label>
    </div>
    <label class="field" style="margin-top:10px"><span>Motivo / detalle</span><input v-model="motivo" maxlength="200" :placeholder="tipo === 'merma' ? 'Ej.: se cayó y se rompió' : 'Ej.: abrí un envase nuevo'"></label>
    <div class="barra-guardar"><div class="spacer"></div><button class="btn primary" :disabled="!(+cantidad > 0)" @click="guardar">Registrar</button></div>
  </div>

  <div v-if="recientes.length" class="card">
    <h2>Últimos registros</h2>
    <div class="table-wrap"><table><tbody>
      <tr v-for="m in recientes" :key="m.id"><td>{{ fechaCorta(m.fecha) }}</td><td>{{ m.producto }}</td><td><span class="pill" :class="m.tipo === 'merma' ? 'warn' : 'muted'">{{ m.tipo }}</span></td>
        <td class="num">{{ num(-m.cantidad, 2) }} {{ m.medida }}</td><td>{{ m.usuario }}</td><td>{{ m.motivo }}</td></tr>
    </tbody></table></div>
  </div>
</template>
