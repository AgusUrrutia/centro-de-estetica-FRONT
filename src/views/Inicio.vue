<script setup>
import { ref, computed, onMounted } from 'vue';
import { useSesion } from '../stores/sesion';
import { get, qs } from '../lib/api';
import { intentar } from '../lib/ui';
import { fmt, num, hoy, primeroDeMes, fechaCorta } from '../lib/formato';

const s = useSesion();
const deHoy = ref([]);
const delMes = ref([]);
const resumen = ref(null);
const alertas = ref([]);
const turnosHoy = ref([]);

const validas = (l) => l.filter((a) => a.estado === 'registrada');
const comisionMes = computed(() => validas(delMes.value).reduce((a, x) => a + x.comision_monto, 0));

onMounted(async () => {
  // Sin atenciones.ver_todas la API ya devuelve solo las propias
  const mias = s.puede('atenciones.ver_todas') ? { usuario_id: s.usuario.id } : {};
  const tareas = [
    get('/atenciones' + qs({ ...mias, desde: hoy(), hasta: hoy() })).then((r) => (deHoy.value = r)),
    get('/atenciones' + qs({ ...mias, desde: primeroDeMes(), hasta: hoy() })).then((r) => (delMes.value = r)),
  ];
  if (s.puede('reportes.ver')) tareas.push(get('/reportes/resumen').then((r) => (resumen.value = r)));
  if (s.puede('turnos.gestionar')) {
    const soloMios = s.usuario.rol === 'empleado' ? { usuario_id: s.usuario.id } : {};
    tareas.push(get('/turnos' + qs({ ...soloMios, desde: hoy(), hasta: hoy(), estado: 'reservado,confirmado' })).then((r) => (turnosHoy.value = r)));
  }
  if (s.puede('stock.ver')) tareas.push(get('/stock/alertas').then((r) => (alertas.value = r)));
  await intentar(() => Promise.all(tareas));
});
</script>

<template>
  <h2 style="margin:4px 0 14px">Hola, {{ s.usuario.nombre }} 👋</h2>

  <div class="acciones-grandes">
    <RouterLink v-if="s.puede('turnos.gestionar')" to="/agenda" class="accion"><span class="ico">📅</span>Agenda<small>{{ turnosHoy.length ? `${turnosHoy.length} turno(s) hoy` : 'Sin turnos pendientes hoy' }}</small></RouterLink>
    <RouterLink v-if="s.puede('atenciones.registrar')" to="/atencion" class="accion"><span class="ico">💅</span>Registrar atención<small>Servicio realizado y material usado</small></RouterLink>
    <RouterLink v-if="s.puede('stock.consumir')" to="/material" class="accion"><span class="ico">🧴</span>Usé material<small>Consumo suelto o merma</small></RouterLink>
    <RouterLink v-if="s.puede('stock.ver')" to="/stock" class="accion"><span class="ico">📦</span>Stock<small>{{ alertas.length ? `${alertas.length} producto(s) en mínimo` : 'Todo en orden' }}</small></RouterLink>
    <RouterLink v-if="s.puede('clientes.gestionar')" to="/clientes" class="accion"><span class="ico">👤</span>Clientes<small>Fichas e historial</small></RouterLink>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="l">Mis atenciones hoy</div><div class="v">{{ validas(deHoy).length }}</div></div>
    <div class="kpi"><div class="l">Mis atenciones del mes</div><div class="v">{{ validas(delMes).length }}</div></div>
    <div v-if="s.usuario.comision_pct > 0" class="kpi"><div class="l">Mi comisión del mes</div><div class="v">{{ fmt(comisionMes) }}</div></div>
    <template v-if="resumen">
      <div class="kpi"><div class="l">Ingresos del mes (salón)</div><div class="v">{{ fmt(resumen.totales.ingresos) }}</div><div class="d">{{ num(resumen.totales.atenciones, 0) }} atenciones</div></div>
      <div class="kpi"><div class="l">Resultado del mes</div><div class="v" :style="{ color: resumen.totales.resultado < 0 ? 'var(--bad)' : 'var(--ok)' }">{{ fmt(resumen.totales.resultado) }}</div><div class="d">ingresos − comisiones − gastos</div></div>
    </template>
  </div>

  <div v-if="turnosHoy.length" class="card">
    <div class="row"><h2>{{ s.usuario.rol === 'empleado' ? 'Mis turnos de hoy' : 'Turnos de hoy' }}</h2><div class="spacer"></div><RouterLink to="/agenda" class="link">Ver agenda →</RouterLink></div>
    <div class="table-wrap"><table>
      <tbody><tr v-for="t in turnosHoy" :key="t.id">
        <td><b>{{ t.inicio.slice(11, 16) }}</b></td><td>{{ t.tratamiento || 'Turno' }}</td><td>{{ t.cliente || '' }}</td>
        <td v-if="s.usuario.rol !== 'empleado'"><i v-if="t.color" class="pill" :style="{ background: t.color }">&nbsp;</i> {{ t.profesional || 'Sin asignar' }}</td>
        <td><span class="pill" :class="t.estado === 'confirmado' ? 'ok' : 'muted'">{{ t.estado === 'confirmado' ? 'Confirmado' : 'Reservado' }}</span></td>
      </tr></tbody>
    </table></div>
  </div>

  <div v-if="alertas.length" class="card">
    <h2>Productos en stock mínimo</h2>
    <div class="table-wrap"><table>
      <thead><tr><th>Producto</th><th class="num">Stock (envases)</th><th class="num">Mínimo</th></tr></thead>
      <tbody><tr v-for="p in alertas" :key="p.id"><td>{{ p.nombre }}</td><td class="num">{{ num(p.stock, 2) }}</td><td class="num">{{ num(p.stock_minimo, 2) }}</td></tr></tbody>
    </table></div>
  </div>

  <div class="card">
    <h2>Mis atenciones de hoy</h2>
    <p v-if="!deHoy.length" class="hint">Todavía no registraste atenciones hoy.</p>
    <div v-else class="table-wrap"><table>
      <tbody><tr v-for="a in deHoy" :key="a.id" :class="{ anulada: a.estado === 'anulada' }">
        <td>{{ fechaCorta(a.fecha) }}</td><td>{{ a.tratamiento }}</td><td>{{ a.cliente || '' }}</td><td class="num">{{ fmt(a.precio_cobrado) }}</td>
      </tr></tbody>
    </table></div>
  </div>
</template>
