<script setup>
import { confirmar, pedirTexto } from '../lib/dialogo';
// ABM de usuarios del salón.
import { ref, onMounted } from 'vue';
import { useSesion } from '../stores/sesion';
import { get, post, put, del } from '../lib/api';
import { intentar } from '../lib/ui';
import { ROLES, fechaLarga } from '../lib/formato';
import Modal from '../components/Modal.vue';

const s = useSesion();
const lista = ref([]);
const edit = ref(null);

const cargar = async () => (lista.value = (await intentar(() => get('/usuarios'))) || []);
onMounted(cargar);

const CAMPOS = ['nombre', 'apellido', 'email', 'rol', 'telefono', 'dni', 'comision_pct', 'color_agenda'];
function abrir(u) {
  edit.value = u ? { ...u } : { nombre: '', apellido: '', email: '', rol: 'empleado', telefono: '', dni: '', comision_pct: 0, color_agenda: '', password: '' };
}
async function guardar() {
  const u = edit.value;
  const body = Object.fromEntries(CAMPOS.map((k) => [k, u[k]]));
  const ok = await intentar(() => (u.id ? put(`/usuarios/${u.id}`, body) : post('/usuarios', { ...body, password: u.password })), 'Usuario guardado');
  if (ok) { edit.value = null; cargar(); }
}
async function blanquear() {
  const password = await pedirTexto('Blanquear contraseña', 'Nueva contraseña provisoria (mín. 8). Se le pedirá cambiarla al entrar');
  if (password) await intentar(() => post(`/usuarios/${edit.value.id}/password`, { password }), 'Contraseña blanqueada');
}
async function toggleActivo(u) {
  if (u.activo && !(await confirmar(`¿Dar de baja a ${u.nombre}? No va a poder ingresar.`, { peligro: true }))) return;
  if (await intentar(() => (u.activo ? del(`/usuarios/${u.id}`) : put(`/usuarios/${u.id}`, { activo: 1 })))) { edit.value = null; cargar(); }
}
</script>

<template>
  <div class="card">
    <div class="row"><div><h2>Usuarios</h2><p class="hint">Personas que usan la app en este salón. Las bajas no se borran: quedan en el historial de atenciones.</p></div>
      <div class="spacer"></div><button class="btn primary" @click="abrir(null)">+ Usuario</button></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th class="num">Comisión</th><th>Último acceso</th><th>Estado</th></tr></thead>
      <tbody><tr v-for="u in lista" :key="u.id" class="clic" @click="abrir(u)">
        <td><span v-if="u.color_agenda" class="pill" :style="{ background: u.color_agenda }">&nbsp;</span> {{ u.nombre }} {{ u.apellido || '' }}</td>
        <td>{{ u.email }}</td><td>{{ ROLES[u.rol] }}</td><td class="num">{{ u.comision_pct }}%</td>
        <td>{{ u.ultimo_acceso ? fechaLarga(u.ultimo_acceso) : 'nunca' }}</td>
        <td><span class="pill" :class="u.activo ? 'ok' : 'muted'">{{ u.activo ? 'activo' : 'baja' }}</span>
          <span v-if="u.debe_cambiar_pass && u.activo" class="pill warn">clave provisoria</span></td>
      </tr></tbody>
    </table></div>
  </div>

  <Modal v-if="edit" :titulo="edit.id ? `${edit.nombre} ${edit.apellido || ''}` : 'Nuevo usuario'" @cerrar="edit = null">
    <div class="grid">
      <label class="field"><span>Nombre</span><input v-model="edit.nombre"></label>
      <label class="field"><span>Apellido</span><input v-model="edit.apellido"></label>
      <label class="field"><span>Email (para ingresar)</span><input v-model="edit.email" type="email"></label>
      <label class="field"><span>Rol</span><select v-model="edit.rol" :disabled="edit.id === s.usuario.id">
        <option value="empleado">{{ ROLES.empleado }}</option><option value="encargado">{{ ROLES.encargado }}</option><option value="dueno">{{ ROLES.dueno }}</option></select></label>
      <label class="field"><span>Teléfono</span><input v-model="edit.telefono" inputmode="tel"></label>
      <label class="field"><span>DNI</span><input v-model="edit.dni"></label>
      <label class="field"><span>Comisión % sobre lo cobrado</span><input v-model.number="edit.comision_pct" type="number" min="0" max="100" step="1"></label>
      <label class="field"><span>Color en agenda</span><input v-model="edit.color_agenda" type="color"></label>
      <label v-if="!edit.id" class="field"><span>Contraseña provisoria (mín. 8)</span><input v-model="edit.password"></label>
    </div>
    <p v-if="!edit.id" class="hint" style="margin-top:10px">Al primer ingreso se le va a pedir que la cambie.</p>
    <template #acciones>
      <template v-if="edit.id && edit.id !== s.usuario.id">
        <button class="btn" @click="blanquear">Blanquear contraseña</button>
        <button class="btn" :class="{ danger: edit.activo }" @click="toggleActivo(edit)">{{ edit.activo ? 'Dar de baja' : 'Reactivar' }}</button>
      </template>
      <div class="spacer"></div>
      <button class="btn" @click="edit = null">Cancelar</button><button class="btn primary" @click="guardar">Guardar</button>
    </template>
  </Modal>
</template>
