<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSesion, comoDemo } from './stores/sesion';
import { rutas } from './router';
import { toastEstado } from './lib/ui';
import { ROLES } from './lib/formato';
import { MODO_DEMO } from './lib/api';
import Dialogo from './components/Dialogo.vue';

// Demo: fuera de los iframes de la portada, link para volver a elegir vista
const enPortada = MODO_DEMO && !!comoDemo && window.name.startsWith('como-');

const s = useSesion();
const route = useRoute();
const router = useRouter();

const conMenu = computed(() => s.usuario && !route.meta.publica && route.name !== 'cambiar-password');
const visibles = (grupo) => rutas.filter((r) => r.meta?.menu && r.meta.grupo === grupo && (!r.meta.permiso || s.puede(r.meta.permiso)));
const menuOp = computed(() => (s.salon ? visibles('op') : []));
const menuAdmin = computed(() => (s.salon ? visibles('admin') : []));

async function salir() {
  // Demo: primero se sale de la pantalla (que usa los datos del usuario) y después se cierra la sesión
  if (MODO_DEMO && !comoDemo) { await router.push({ name: 'demo' }); return s.logout(); }
  await s.logout();
  router.push({ name: 'login' });
}
</script>

<template>
  <header v-if="conMenu" class="top noprint">
    <h1>
      <img v-if="s.salon?.logo_url" :src="s.salon.logo_url" alt="">
      <span v-else>✿</span>
      {{ s.salon?.nombre || 'Administración' }}
      <span v-if="MODO_DEMO" class="pill ind" style="font-size:11px">DEMO</span>
      <a v-if="MODO_DEMO && !enPortada" href="#" class="link" style="font-size:12px;font-weight:400" @click.prevent="salir">← cambiar vista</a>
    </h1>
    <nav class="menu">
      <RouterLink v-for="r in menuOp" :key="r.name" :to="r.path">{{ r.meta.menu }}</RouterLink>
      <span v-if="menuAdmin.length" class="sep"></span>
      <RouterLink v-for="r in menuAdmin" :key="r.name" :to="r.path">{{ r.meta.menu }}</RouterLink>
      <template v-if="s.esSuperadmin"><span class="sep"></span><RouterLink to="/salones">Salones</RouterLink></template>
    </nav>
    <div class="spacer"></div>
    <div class="usuario">
      <span>{{ s.usuario.nombre }} · {{ ROLES[s.usuario.rol] }}</span>
      <RouterLink to="/cambiar-password" class="link" title="Cambiar contraseña">🔑</RouterLink>
      <button class="btn" @click="salir">Salir</button>
    </div>
  </header>

  <main v-if="conMenu"><RouterView /></main>
  <RouterView v-else />

  <div v-if="toastEstado.visible" class="toast" :class="{ err: toastEstado.error }">{{ toastEstado.texto }}</div>
  <Dialogo />
</template>
