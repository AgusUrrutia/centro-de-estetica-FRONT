<script setup>
// Solo superadmin: salones/marcas que usan la plantilla, alta de salón con su dueño y elección del salón con el que operar.
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useSesion } from '../stores/sesion';
import { get, post, put } from '../lib/api';
import { intentar } from '../lib/ui';
import Modal from '../components/Modal.vue';

const s = useSesion();
const router = useRouter();
const salones = ref([]);
const nuevo = ref(null);

const cargar = async () => (salones.value = await intentar(() => get('/salones')) || []);
onMounted(cargar);

async function operar(id) {
  await intentar(() => s.elegirSalon(id));
  router.push('/');
}
function abrirNuevo() {
  nuevo.value = { slug: '', nombre: '', color_primario: '#b4517a', color_suave: '#f6e3eb', dueno: { nombre: '', email: '', password: '' } };
}
async function crear() {
  if (await intentar(() => post('/salones', nuevo.value), 'Salón creado')) { nuevo.value = null; cargar(); }
}
async function activar(x) {
  await intentar(() => put(`/salones/${x.id}`, { activo: x.activo ? 0 : 1 }));
  cargar();
}
</script>

<template>
  <div class="card">
    <div class="row"><div><h2>Salones</h2><p class="hint">Cada salón es una marca que usa la plantilla. Elegí con cuál operar.</p></div>
      <div class="spacer"></div><button class="btn primary" @click="abrirNuevo">+ Salón</button></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Salón</th><th>Slug</th><th class="num">Usuarios activos</th><th>Estado</th><th></th></tr></thead>
      <tbody>
        <tr v-for="x in salones" :key="x.id">
          <td><span class="pill" :style="{ background: x.color_suave, color: x.color_primario }">●</span> {{ x.nombre }}</td>
          <td>{{ x.slug }}</td>
          <td class="num">{{ x.usuarios_activos }}</td>
          <td><span class="pill" :class="x.activo ? 'ok' : 'muted'">{{ x.activo ? 'activo' : 'suspendido' }}</span></td>
          <td class="row">
            <button class="btn" :class="{ primary: s.salonElegido === x.id }" :disabled="!x.activo" @click="operar(x.id)">{{ s.salonElegido === x.id ? 'Operando' : 'Operar' }}</button>
            <button class="btn" @click="activar(x)">{{ x.activo ? 'Suspender' : 'Reactivar' }}</button>
          </td>
        </tr>
      </tbody>
    </table></div>
  </div>

  <Modal v-if="nuevo" titulo="Nuevo salón" @cerrar="nuevo = null">
    <div class="grid">
      <label class="field"><span>Nombre</span><input v-model="nuevo.nombre"></label>
      <label class="field"><span>Slug (minúsculas y guiones)</span><input v-model="nuevo.slug"></label>
      <label class="field"><span>Color principal</span><input v-model="nuevo.color_primario" type="color"></label>
      <label class="field"><span>Color suave</span><input v-model="nuevo.color_suave" type="color"></label>
    </div>
    <h3>Dueño/a</h3>
    <div class="grid">
      <label class="field"><span>Nombre</span><input v-model="nuevo.dueno.nombre"></label>
      <label class="field"><span>Email</span><input v-model="nuevo.dueno.email" type="email"></label>
      <label class="field"><span>Contraseña inicial</span><input v-model="nuevo.dueno.password"></label>
    </div>
    <template #acciones><button class="btn" @click="nuevo = null">Cancelar</button><button class="btn primary" @click="crear">Crear</button></template>
  </Modal>
</template>
