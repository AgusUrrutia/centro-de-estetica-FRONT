<script setup>
// Buscador de clientes con alta rápida. v-model = cliente elegido ({id, nombre, apellido, ...}) o null.
import { ref, watch } from 'vue';
import { get, post, qs } from '../lib/api';
import { intentar } from '../lib/ui';

const modelo = defineModel({ default: null });
const q = ref('');
const resultados = ref([]);
const nuevo = ref(null);
let timer;

watch(q, (v) => {
  clearTimeout(timer);
  if (v.trim().length < 2) return (resultados.value = []);
  timer = setTimeout(async () => {
    const r = (await intentar(() => get('/clientes' + qs({ q: v.trim(), limit: 8 })))) || [];
    if (q.value === v) resultados.value = r; // descartar respuestas de búsquedas viejas
  }, 250);
});

function elegir(c) { modelo.value = c; q.value = ''; resultados.value = []; }
async function crear() {
  const c = await intentar(() => post('/clientes', nuevo.value), 'Cliente creado');
  if (c) { elegir(c); nuevo.value = null; }
}
</script>

<template>
  <div v-if="modelo" class="row">
    <span class="pill ind">{{ modelo.nombre }} {{ modelo.apellido || '' }}</span>
    <span class="hint" style="margin:0">{{ modelo.telefono || '' }}</span>
    <button class="icon" title="Quitar" @click="modelo = null">✕</button>
  </div>
  <template v-else-if="nuevo">
    <div class="grid">
      <label class="field"><span>Nombre</span><input v-model="nuevo.nombre"></label>
      <label class="field"><span>Apellido</span><input v-model="nuevo.apellido"></label>
      <label class="field"><span>Teléfono</span><input v-model="nuevo.telefono" inputmode="tel"></label>
      <label class="field"><span>Email (para recordatorios)</span><input v-model="nuevo.email" type="email" inputmode="email"></label>
    </div>
    <div class="row" style="margin-top:8px"><button class="btn primary" @click="crear">Guardar cliente</button><button class="btn" @click="nuevo = null">Cancelar</button></div>
  </template>
  <div v-else>
    <div class="row">
      <input v-model="q" placeholder="Buscar por nombre o teléfono…" style="flex:1;min-width:200px">
      <button class="btn" @click="nuevo = { nombre: q, apellido: '', telefono: '', email: '' }">+ Nuevo</button>
    </div>
    <div v-if="resultados.length" class="lineas" style="margin-top:6px">
      <div v-for="c in resultados" :key="c.id" class="linea" style="cursor:pointer" @click="elegir(c)">
        <div class="nombre">{{ c.nombre }} {{ c.apellido || '' }}<small>{{ c.telefono || c.email || '' }}</small></div>
      </div>
    </div>
  </div>
</template>
