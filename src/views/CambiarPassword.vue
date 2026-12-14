<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useSesion } from '../stores/sesion';
import { post } from '../lib/api';
import { toast } from '../lib/ui';

const s = useSesion();
const router = useRouter();
const actual = ref('');
const nueva = ref('');
const repetir = ref('');
const error = ref('');

async function guardar() {
  error.value = '';
  if (nueva.value !== repetir.value) return (error.value = 'Las contraseñas nuevas no coinciden');
  try {
    await post('/auth/cambiar-password', { actual: actual.value, nueva: nueva.value });
    s.usuario.debe_cambiar_pass = 0;
    toast('Contraseña actualizada');
    router.replace('/');
  } catch (e) {
    error.value = e.texto || e.message;
  }
}
</script>

<template>
  <div class="login">
    <form class="card" @submit.prevent="guardar">
      <h1>Cambiar contraseña</h1>
      <p v-if="s.usuario?.debe_cambiar_pass" class="hint" style="text-align:center">Es tu primer ingreso: elegí una contraseña propia.</p>
      <div class="field"><span>Contraseña actual</span><input v-model="actual" type="password" autocomplete="current-password" required></div>
      <div class="field" style="margin-top:10px"><span>Nueva (mínimo 8 caracteres)</span><input v-model="nueva" type="password" minlength="8" autocomplete="new-password" required></div>
      <div class="field" style="margin-top:10px"><span>Repetir nueva</span><input v-model="repetir" type="password" minlength="8" autocomplete="new-password" required></div>
      <div v-if="error" class="error">{{ error }}</div>
      <button class="btn primary w" style="margin-top:14px">Guardar</button>
      <button v-if="!s.usuario?.debe_cambiar_pass" type="button" class="btn w" style="margin-top:8px" @click="router.back()">Volver</button>
      <button v-else type="button" class="btn w" style="margin-top:8px" @click="s.logout().then(() => router.replace('/login'))">Salir</button>
    </form>
  </div>
</template>
