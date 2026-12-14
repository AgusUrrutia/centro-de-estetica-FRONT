<script setup>
import { ref, onMounted } from 'vue';
import { get, qs } from '../lib/api';
import { intentar } from '../lib/ui';
import { fmt, num, hoy, primeroDeMes, medioPago } from '../lib/formato';

const desde = ref(primeroDeMes());
const hasta = ref(hoy());
const r = ref(null);
const cargar = async () => (r.value = await intentar(() => get('/reportes/resumen' + qs({ desde: desde.value, hasta: hasta.value }))));
onMounted(cargar);
</script>

<template>
  <div class="row" style="margin-bottom:12px">
    <h2 style="margin:0">Reportes</h2><div class="spacer"></div>
    <label class="row" style="gap:4px">Desde <input v-model="desde" type="date" @change="cargar"></label>
    <label class="row" style="gap:4px">Hasta <input v-model="hasta" type="date" @change="cargar"></label>
    <button class="btn noprint" onclick="window.print()">Imprimir</button>
  </div>
  <div v-if="!r" class="cargando">Cargando…</div>
  <template v-else>
    <div class="kpis">
      <div class="kpi"><div class="l">Atenciones</div><div class="v">{{ num(r.totales.atenciones, 0) }}</div></div>
      <div class="kpi"><div class="l">Ingresos</div><div class="v">{{ fmt(r.totales.ingresos) }}</div></div>
      <div class="kpi"><div class="l">Comisiones</div><div class="v">{{ fmt(r.totales.comisiones) }}</div></div>
      <div class="kpi"><div class="l">Gastos pagados</div><div class="v">{{ fmt(r.totales.gastos) }}</div></div>
      <div class="kpi"><div class="l">Resultado</div><div class="v" :style="{ color: r.totales.resultado < 0 ? 'var(--bad)' : 'var(--ok)' }">{{ fmt(r.totales.resultado) }}</div><div class="d">ingresos − comisiones − gastos</div></div>
      <div class="kpi"><div class="l">Insumos consumidos</div><div class="v">{{ fmt(r.totales.insumos) }}</div><div class="d">Margen bruto: {{ fmt(r.totales.margen_bruto) }}</div></div>
    </div>

    <div class="card"><h2>Por tratamiento</h2><div class="table-wrap"><table>
      <thead><tr><th>Tratamiento</th><th class="num">Atenciones</th><th class="num">Ingresos</th><th class="num">Insumos</th><th class="num">Comisiones</th></tr></thead>
      <tbody><tr v-for="x in r.por_tratamiento" :key="x.id"><td>{{ x.nombre }}</td><td class="num">{{ x.atenciones }}</td><td class="num">{{ fmt(x.ingresos) }}</td><td class="num">{{ fmt(x.insumos) }}</td><td class="num">{{ fmt(x.comisiones) }}</td></tr>
        <tr v-if="!r.por_tratamiento.length"><td colspan="5" class="hint">Sin atenciones en el período.</td></tr></tbody>
    </table></div></div>

    <div class="grid" style="align-items:start">
      <div class="card"><h2>Por empleada</h2><table>
        <thead><tr><th>Nombre</th><th class="num">Atenciones</th><th class="num">Ingresos</th><th class="num">Comisión</th></tr></thead>
        <tbody><tr v-for="x in r.por_empleado" :key="x.id"><td>{{ x.nombre }}</td><td class="num">{{ x.atenciones }}</td><td class="num">{{ fmt(x.ingresos) }}</td><td class="num">{{ fmt(x.comisiones) }}</td></tr></tbody>
      </table></div>
      <div class="card"><h2>Por medio de pago</h2><table>
        <tbody><tr v-for="x in r.por_medio_pago" :key="x.medio_pago"><td>{{ medioPago(x.medio_pago) }}</td><td class="num">{{ x.atenciones }}</td><td class="num">{{ fmt(x.ingresos) }}</td></tr></tbody>
      </table></div>
      <div class="card"><h2>Gastos por categoría</h2><table>
        <tbody><tr v-for="x in r.gastos_por_categoria" :key="x.categoria"><td>{{ x.categoria }}</td><td class="num">{{ fmt(x.total) }}</td></tr></tbody>
      </table></div>
    </div>
  </template>
</template>
