<script setup>
import { ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useSesion } from '../stores/sesion';
import { urlApi, setUrlApi, MODO_DEMO } from '../lib/api';

const DEMO = [
  ['gaby@demo.local', 'Gaby', 'Dueña'], ['sol@demo.local', 'Sol', 'Encargada'],
  ['camila@demo.local', 'Camila', 'Empleada · manicuría'], ['valentina@demo.local', 'Valentina', 'Empleada · pestañas y cejas'],
];
async function entrarDemo(mail) {
  email.value = mail;
  password.value = 'Demo1234';
  await entrar();
}

const s = useSesion();
const router = useRouter();
const route = useRoute();
const email = ref('');
const password = ref('');
const error = ref('');
const enviando = ref(false);
const verServidor = ref(false);
const servidor = ref(urlApi());

async function entrar() {
  error.value = '';
  enviando.value = true;
  try {
    await s.login(email.value.trim(), password.value);
    router.replace(route.query.r || '/');
  } catch (e) {
    error.value = e.texto || e.message;
  } finally {
    enviando.value = false;
  }
}
function guardarServidor() {
  setUrlApi(servidor.value.trim());
  servidor.value = urlApi();
  verServidor.value = false;
}
</script>

<template>
  <div class="login">
    <form class="card" @submit.prevent="entrar">
      <h1>✿ Centro de Estética</h1>
      <p class="hint" style="text-align:center">Ingresá con tu usuario</p>
      <div class="field"><span>Email</span><input v-model="email" type="email" autocomplete="username" required autofocus></div>
      <div class="field" style="margin-top:10px"><span>Contraseña</span><input v-model="password" type="password" autocomplete="current-password" required></div>
      <div v-if="error" class="error">{{ error }}</div>
      <button class="btn primary w" style="margin-top:14px" :disabled="enviando">{{ enviando ? 'Ingresando…' : 'Ingresar' }}</button>
      <template v-if="MODO_DEMO">
        <p class="hint" style="margin:18px 0 8px;text-align:center">Demo: entrá directo como…</p>
        <div class="opciones">
          <button v-for="[m, n, r] in DEMO" :key="m" type="button" class="opcion" @click="entrarDemo(m)">{{ n }}<small>{{ r }}</small></button>
        </div>
      </template>
      <p v-else class="hint" style="margin-top:16px;text-align:center">
        <span class="link" @click="verServidor = !verServidor">Servidor</span>
      </p>
      <div v-if="verServidor" class="field">
        <span>URL de la API</span>
        <input v-model="servidor" class="w">
        <button type="button" class="btn" style="margin-top:6px" @click="guardarServidor">Guardar</button>
      </div>
    </form>
  </div>
</template>
