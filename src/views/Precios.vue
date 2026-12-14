<script setup>
import { confirmar } from '../lib/dialogo';
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useSesion } from '../stores/sesion';
import { get, post, put } from '../lib/api';
import { intentar } from '../lib/ui';
import { fmt, num, pct, porCategoria } from '../lib/formato';
import Pill from '../components/Pill.vue';

const s = useSesion();
const router = useRouter();
const tratamientos = ref([]);
const aumPct = ref(10);

const cargar = async () => (tratamientos.value = (await intentar(() => get('/tratamientos'))) || []);
onMounted(cargar);

const tablas = computed(() => [
  { tipo: 'individual', titulo: 'Tratamientos individuales', hint: 'Tocá el nombre para editar qué productos usa.', grupos: porCategoria(tratamientos.value.filter((t) => t.tipo === 'individual')) },
  { tipo: 'combo', titulo: 'Combos', hint: '"Por separado" = suma de los precios de los tratamientos incluidos.', grupos: porCategoria(tratamientos.value.filter((t) => t.tipo === 'combo')) },
]);
const conPrecio = computed(() => tratamientos.value.filter((t) => t.precio));
const bajos = computed(() => conPrecio.value.filter((t) => t.calculo.margen < s.margenObjetivo).length);
const fijo = computed(() => tratamientos.value[0]?.calculo.fijo || 0);
const atencionesMes = computed(() => tratamientos.value.reduce((a, t) => a + (+t.por_semana || 0), 0) * s.semanasMes);

async function guardar(t, campo, e) {
  const v = Math.max(0, parseFloat(e.target.value) || 0);
  if (await intentar(() => put(`/tratamientos/${t.id}`, { [campo]: v }))) cargar();
}
async function usarSug(t) { if (await intentar(() => put(`/tratamientos/${t.id}`, { precio: t.calculo.sugerido }))) cargar(); }
async function aumentar() {
  if (!(await confirmar(`¿Aumentar ${aumPct.value}% todos los precios cargados?`))) return;
  if (await intentar(() => post('/tratamientos/aumentar-precios', { porcentaje: +aumPct.value }), 'Precios actualizados')) cargar();
}
async function todosSug() {
  if (!(await confirmar('¿Reemplazar todos los precios por los sugeridos?'))) return;
  if (await intentar(() => post('/tratamientos/aplicar-sugeridos'), 'Precios actualizados')) cargar();
}
</script>

<template>
  <div class="kpis">
    <div class="kpi"><div class="l">Con precio cargado</div><div class="v">{{ conPrecio.length }} / {{ tratamientos.length }}</div></div>
    <div class="kpi"><div class="l">Margen objetivo</div><div class="v">{{ s.margenObjetivo }}%</div><div class="d">Se cambia en Configuración</div></div>
    <div class="kpi"><div class="l">Gastos fijos por atención</div><div class="v">{{ fmt(fijo) }}</div><div class="d">{{ num(atencionesMes, 0) }} atenciones/mes estimadas</div></div>
    <div class="kpi"><div class="l">Por debajo del objetivo</div><div class="v" :style="{ color: bajos ? 'var(--warn)' : 'var(--ok)' }">{{ bajos }}</div></div>
  </div>
  <div class="row noprint" style="margin-bottom:12px">
    <input v-model="aumPct" class="s" type="number"> <button class="btn" @click="aumentar">Aumentar todos los precios %</button>
    <button class="btn" @click="todosSug">Aplicar sugeridos a todos</button>
    <div class="spacer"></div><button class="btn" onclick="window.print()">Imprimir</button>
  </div>

  <div v-for="tb in tablas" :key="tb.tipo" class="card">
    <h2>{{ tb.titulo }}</h2><p class="hint">{{ tb.hint }}</p>
    <div class="table-wrap"><table>
      <thead><tr><th>Tratamiento</th><th class="num">Insumos</th><th class="num">Costo total</th><th class="num">Sugerido</th><th class="num">Precio</th>
        <th v-if="tb.tipo === 'combo'" class="num">Por separado</th><th class="num">Ganancia</th><th class="num">Margen</th><th class="num">x semana</th></tr></thead>
      <tbody>
        <template v-for="[cat, lista] in tb.grupos" :key="cat">
          <tr class="group"><td :colspan="tb.tipo === 'combo' ? 9 : 8">{{ cat }}</td></tr>
          <tr v-for="t in lista" :key="t.id">
            <td><span class="link" @click="router.push({ name: 'tratamientos', query: { id: t.id } })">{{ t.nombre }}</span></td>
            <td class="num">{{ fmt(t.calculo.insumos) }}</td>
            <td class="num">{{ fmt(t.calculo.total) }}</td>
            <td class="num">{{ fmt(t.calculo.sugerido) }} <button class="icon" title="Usar sugerido" @click="usarSug(t)">⤵</button></td>
            <td class="num"><input class="n" type="number" min="0" step="100" :value="t.precio || ''" placeholder="—" @change="guardar(t, 'precio', $event)"></td>
            <td v-if="tb.tipo === 'combo'" class="num">{{ t.precio_por_separado ? fmt(t.precio_por_separado) : '—' }}
              <small v-if="t.descuento_combo_pct != null" style="color:var(--muted)">({{ pct(t.descuento_combo_pct) }} desc.)</small></td>
            <td class="num">{{ t.calculo.ganancia == null ? '—' : fmt(t.calculo.ganancia) }}</td>
            <td class="num"><Pill :margen="t.calculo.margen" /></td>
            <td class="num"><input class="s" type="number" min="0" :value="t.por_semana" title="Atenciones por semana" @change="guardar(t, 'por_semana', $event)"></td>
          </tr>
        </template>
        <tr v-if="!tb.grupos.length"><td colspan="9" class="hint">No hay {{ tb.tipo === 'combo' ? 'combos' : 'tratamientos' }} cargados.</td></tr>
      </tbody>
    </table></div>
  </div>
</template>
