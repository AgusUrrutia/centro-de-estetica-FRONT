<script setup>
import { confirmar } from '../lib/dialogo';
import { ref, onMounted } from 'vue';
import { get, post, put, del, qs } from '../lib/api';
import { intentar } from '../lib/ui';
import { fmt, fechaLarga } from '../lib/formato';
import Modal from '../components/Modal.vue';

const lista = ref([]);
const q = ref('');
const edit = ref(null);
const historial = ref([]);
let timer;

const cargar = async () => (lista.value = (await intentar(() => get('/clientes' + qs({ q: q.value.trim(), limit: 500 })))) || []);
onMounted(cargar);
const buscar = () => { clearTimeout(timer); timer = setTimeout(cargar, 300); };

async function abrir(c) {
  edit.value = c ? { ...c } : { nombre: '', apellido: '', telefono: '', email: '', fecha_nac: '', notas: '' };
  historial.value = c ? (await intentar(() => get('/atenciones' + qs({ cliente_id: c.id, limit: 50 })))) || [] : [];
}
async function guardar() {
  const { id, nombre, apellido, telefono, email, fecha_nac, notas } = edit.value;
  const body = { nombre, apellido, telefono, email, fecha_nac: fecha_nac || null, notas };
  if (await intentar(() => (id ? put(`/clientes/${id}`, body) : post('/clientes', body)), 'Cliente guardado')) { edit.value = null; cargar(); }
}
async function baja() {
  if (!(await confirmar(`¿Dar de baja a ${edit.value.nombre}?`, { peligro: true }))) return;
  if (await intentar(() => del(`/clientes/${edit.value.id}`), 'Cliente dado de baja')) { edit.value = null; cargar(); }
}
</script>

<template>
  <div class="card">
    <div class="row"><h2>Clientes</h2><div class="spacer"></div>
      <input v-model="q" placeholder="Buscar nombre, teléfono o email…" @input="buscar">
      <button class="btn primary" @click="abrir(null)">+ Cliente</button></div>
    <div class="table-wrap" style="margin-top:10px"><table>
      <thead><tr><th>Nombre</th><th>Teléfono</th><th>Email</th><th>Notas</th></tr></thead>
      <tbody>
        <tr v-for="c in lista" :key="c.id" class="clic" @click="abrir(c)">
          <td>{{ c.nombre }} {{ c.apellido || '' }}</td><td>{{ c.telefono }}</td><td>{{ c.email }}</td>
          <td style="max-width:300px;overflow:hidden;text-overflow:ellipsis">{{ c.notas }}</td>
        </tr>
        <tr v-if="!lista.length"><td colspan="4" class="hint">No hay clientes{{ q ? ' que coincidan' : ' cargados' }}.</td></tr>
      </tbody>
    </table></div>
  </div>

  <Modal v-if="edit" :titulo="edit.id ? `${edit.nombre} ${edit.apellido || ''}` : 'Nuevo cliente'" @cerrar="edit = null">
    <div class="grid">
      <label class="field"><span>Nombre</span><input v-model="edit.nombre"></label>
      <label class="field"><span>Apellido</span><input v-model="edit.apellido"></label>
      <label class="field"><span>Teléfono</span><input v-model="edit.telefono" inputmode="tel"></label>
      <label class="field"><span>Email</span><input v-model="edit.email" type="email"></label>
      <label class="field"><span>Fecha de nacimiento</span><input v-model="edit.fecha_nac" type="date"></label>
    </div>
    <label class="field" style="margin-top:10px"><span>Notas (alergias, preferencias…)</span><textarea v-model="edit.notas" rows="3"></textarea></label>
    <template v-if="historial.length">
      <h3>Historial</h3>
      <table><tbody><tr v-for="a in historial" :key="a.id" :class="{ anulada: a.estado === 'anulada' }">
        <td>{{ fechaLarga(a.fecha) }}</td><td>{{ a.tratamiento }}</td><td>{{ a.empleado }}</td><td class="num">{{ fmt(a.precio_cobrado) }}</td></tr></tbody></table>
    </template>
    <template #acciones>
      <button v-if="edit.id" class="btn danger" @click="baja">Dar de baja</button><div class="spacer"></div>
      <button class="btn" @click="edit = null">Cancelar</button><button class="btn primary" @click="guardar">Guardar</button>
    </template>
  </Modal>
</template>
