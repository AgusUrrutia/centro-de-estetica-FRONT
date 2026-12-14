<script setup>
// Proyección de consumo semanal / quincenal / mensual (pestaña "Consumo" del original), calculada por la API.
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useSesion } from '../stores/sesion';
import { get, put } from '../lib/api';
import { intentar } from '../lib/ui';
import { fmt, num, porCategoria } from '../lib/formato';

const s = useSesion();
const router = useRouter();
const d = ref(null);
const cargar = async () => (d.value = await intentar(() => get('/reportes/proyeccion')));
onMounted(cargar);

async function setPorSemana(t, e) {
  if (await intentar(() => put(`/tratamientos/${t.tratamiento_id}`, { por_semana: Math.max(0, parseFloat(e.target.value) || 0) }))) cargar();
}
</script>

<template>
  <div v-if="!d" class="cargando">Cargando…</div>
  <template v-else>
    <div class="kpis">
      <div class="kpi"><div class="l">Insumos por semana</div><div class="v">{{ fmt(d.totales.insumos_semana) }}</div><div class="d">{{ num(d.atenciones_semana, 0) }} atenciones</div></div>
      <div class="kpi"><div class="l">Insumos por quincena</div><div class="v">{{ fmt(d.totales.insumos_quincena) }}</div></div>
      <div class="kpi"><div class="l">Insumos por mes</div><div class="v">{{ fmt(d.totales.insumos_mes) }}</div><div class="d">{{ num(d.semanas_mes) }} semanas ({{ s.salon.dias_mes }} días)</div></div>
      <div class="kpi"><div class="l">Costo total por mes</div><div class="v">{{ fmt(d.totales.costo_total_mes) }}</div><div class="d">insumos + {{ fmt(d.totales.gastos_fijos_mes) }} fijos</div></div>
      <div class="kpi"><div class="l">Ingreso estimado por mes</div><div class="v">{{ fmt(d.totales.ingreso_mes) }}</div>
        <div class="d">Resultado: <b :style="{ color: d.totales.resultado_mes < 0 ? 'var(--bad)' : 'var(--ok)' }">{{ fmt(d.totales.resultado_mes) }}</b></div></div>
    </div>

    <div class="card"><h2>Gasto por tratamiento</h2>
      <p class="hint">Cambiá cuántas atenciones de cada tratamiento hacés por semana y se recalcula todo.</p>
      <div class="table-wrap"><table>
        <thead><tr><th>Tratamiento</th><th class="num">Atenciones / semana</th><th class="num">Insumos x atención</th><th class="num">Semana</th><th class="num">Quincena</th><th class="num">Mes</th></tr></thead>
        <tbody><tr v-for="t in d.tratamientos" :key="t.tratamiento_id">
          <td><span class="link" @click="router.push({ name: 'tratamientos', query: { id: t.tratamiento_id } })">{{ t.nombre }}</span> <span v-if="t.tipo === 'combo'" class="pill combo">Combo</span></td>
          <td class="num"><input class="s" type="number" min="0" :value="t.por_semana" @change="setPorSemana(t, $event)"></td>
          <td class="num">{{ fmt(t.insumos_atencion) }}</td><td class="num">{{ fmt(t.gasto_semana) }}</td><td class="num">{{ fmt(t.gasto_quincena) }}</td><td class="num"><b>{{ fmt(t.gasto_mes) }}</b></td>
        </tr></tbody>
        <tfoot><tr><td>Total</td><td class="num">{{ num(d.atenciones_semana, 0) }}</td><td></td><td class="num">{{ fmt(d.totales.insumos_semana) }}</td><td class="num">{{ fmt(d.totales.insumos_quincena) }}</td><td class="num">{{ fmt(d.totales.insumos_mes) }}</td></tr></tfoot>
      </table></div>
    </div>

    <div class="card"><h2>Gasto por producto</h2>
      <p class="hint">Cuánto se usa de cada producto sumando todos los tratamientos, y cuántos envases hacen falta en el mes.</p>
      <div class="table-wrap"><table>
        <thead><tr><th>Producto</th><th class="num">Uso / semana</th><th class="num">Semana</th><th class="num">Quincena</th><th class="num">Mes</th><th class="num">Envases / mes</th><th class="num">Stock</th><th class="num">Compra</th></tr></thead>
        <tbody>
          <template v-for="[cat, lista] in porCategoria(d.productos)" :key="cat">
            <tr class="group"><td colspan="8">{{ cat }}</td></tr>
            <tr v-for="p in lista" :key="p.producto_id">
              <td>{{ p.nombre }}</td><td class="num">{{ num(p.uso_semana) }} {{ p.medida }}</td>
              <td class="num">{{ fmt(p.gasto_semana) }}</td><td class="num">{{ fmt(p.gasto_quincena) }}</td><td class="num"><b>{{ fmt(p.gasto_mes) }}</b></td>
              <td class="num">{{ num(p.envases_mes) }} {{ p.presentacion.toLowerCase() }}</td><td class="num">{{ num(p.stock, 2) }}</td>
              <td class="num"><span v-if="p.comprar > 0" class="pill warn">comprar {{ p.comprar }}</span><span v-else class="pill ok">ok</span></td>
            </tr>
          </template>
          <tr v-if="!d.productos.length"><td colspan="8" class="hint">Cargá atenciones por semana en los tratamientos.</td></tr>
        </tbody>
        <tfoot><tr><td colspan="2">Total</td><td class="num">{{ fmt(d.totales.insumos_semana) }}</td><td class="num">{{ fmt(d.totales.insumos_quincena) }}</td><td class="num">{{ fmt(d.totales.insumos_mes) }}</td><td colspan="3"></td></tr></tfoot>
      </table></div>
    </div>
  </template>
</template>
