<script setup>
// Estado de la conexión con Google (Calendar + Gmail) del usuario logueado y del salón, con los botones para conectar/desconectar.
// El ida y vuelta con Google pasa por la API: /google/conectar da la URL, Google vuelve a /api/google/callback
// y ésta redirige a #/agenda?google=ok (en la app Android muestra "volvé a la app").
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { get, post, del, MODO_DEMO } from '../lib/api';
import { intentar, toast, mostrarError } from '../lib/ui';
import { confirmar } from '../lib/dialogo';
import { useSesion } from '../stores/sesion';

const emit = defineEmits(['cambio']);
const s = useSesion();
const e = ref(null);
const abierto = ref(false);
const ocupado = ref(false);

async function cargar() {
  e.value = MODO_DEMO ? { configurado: false, demo: true } : await intentar(() => get('/google/estado'));
}
onMounted(cargar);
defineExpose({ cargar });

const esApp = () => window.location.origin === 'https://localhost' || window.location.protocol === 'capacitor:';

// Al volver del navegador (Android), refrescar el estado. Un solo listener, que se quita al salir de la pantalla.
function alVolver() {
  if (document.visibilityState !== 'visible') return;
  document.removeEventListener('visibilitychange', alVolver);
  cargar();
  emit('cambio');
}
onBeforeUnmount(() => document.removeEventListener('visibilitychange', alVolver));

async function conectar() {
  ocupado.value = true;
  try {
    if (esApp()) {
      // En Android Google no permite iniciar sesión dentro de la app: se abre el navegador (y la API exige el mail registrado)
      const { url } = await post('/google/conectar', { volver: window.location.origin });
      window.open(url, '_blank');
      toast('Terminá la conexión en el navegador y volvé a la app');
      document.removeEventListener('visibilitychange', alVolver);
      document.addEventListener('visibilitychange', alVolver);
    } else {
      // Web: este navegador guarda un secreto de un solo uso; al volver de Google, la Agenda lo presenta para completar
      const nonce = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
      sessionStorage.setItem('estetica-google-nonce', nonce);
      const volver = window.location.origin + window.location.pathname.replace(/[^/]*$/, ''); // carpeta del front, sin index.html
      const { url } = await post('/google/conectar', { volver, nonce });
      window.location.href = url;
    }
  } catch (err) {
    mostrarError(err);
  } finally {
    ocupado.value = false;
  }
}

async function desconectar() {
  if (!(await confirmar(`¿Desconectar la cuenta ${e.value.cuenta.email}? Los turnos dejan de copiarse a su Google Calendar.`, { ok: 'Desconectar', peligro: true }))) return;
  await intentar(() => del('/google/conexion'), 'Google desconectado');
  await cargar();
  emit('cambio');
}
async function sincronizar() {
  const r = await intentar(() => post('/google/sincronizar'));
  if (r) toast(`${r.sincronizados} turno(s) enviados a Google${r.errores ? ` · ${r.errores} con error` : ''}${r.sin_cuenta ? ` · ${r.sin_cuenta} sin cuenta de Google` : ''}${r.pendientes ? ` · faltan ${r.pendientes}: volvé a tocar` : ''}`, !!r.errores);
  emit('cambio');
}
async function probarMail() {
  const r = await intentar(() => post('/google/probar-mail'));
  if (r) toast(`Mail de prueba enviado a ${r.para}`);
}
</script>

<template>
  <div v-if="e" class="google">
    <button class="chip-google" :class="{ ok: e.cuenta?.estado === 'activa', mal: e.cuenta && e.cuenta.estado !== 'activa' }" @click="abierto = !abierto">
      <span class="g">G</span>
      <template v-if="e.demo">Google (no disponible en la demo)</template>
      <template v-else-if="!e.configurado">Google sin configurar</template>
      <template v-else-if="e.cuenta?.estado === 'activa'">{{ e.cuenta.email }}</template>
      <template v-else-if="e.cuenta">Reconectar Google</template>
      <template v-else>Conectar Google</template>
    </button>

    <div v-if="abierto" class="card panel-google">
      <template v-if="e.demo">
        <p class="hint">En la app real cada persona conecta su Google: los turnos aparecen en su Google Calendar y llegan recordatorios a su Gmail.</p>
      </template>
      <template v-else-if="!e.configurado">
        <p class="hint">El servidor todavía no tiene las credenciales de Google (variables <code>GOOGLE_*</code> de la API). La agenda funciona igual, sin copiar los turnos a Google.</p>
      </template>
      <template v-else>
        <h3 style="margin-top:0">Tu cuenta</h3>
        <template v-if="e.cuenta">
          <p class="hint" style="margin-bottom:6px">
            <b>{{ e.cuenta.email }}</b> · conectada el {{ e.cuenta.conectado_en?.slice(0, 10) }}
            <span v-if="e.cuenta.estado !== 'activa'" class="pill bad">{{ e.cuenta.error || 'sin acceso' }}</span>
          </p>
          <p class="hint">Tus turnos se copian a tu Google Calendar con aviso por mail y en el celular.</p>
          <p v-if="e.mi_email !== e.cuenta.email" class="aviso" style="margin:0 0 10px">Tu usuario de la app es <b>{{ e.mi_email }}</b> y conectaste <b>{{ e.cuenta.email }}</b>: los recordatorios del salón van al mail del usuario.</p>
          <div class="row">
            <button v-if="e.cuenta.estado !== 'activa'" class="btn primary" :disabled="ocupado" @click="conectar">Reconectar</button>
            <button class="btn danger" @click="desconectar">Desconectar</button>
          </div>
        </template>
        <template v-else>
          <p class="hint">Conectá tu Google para que los turnos que te asignen aparezcan en tu Google Calendar, con aviso por mail antes de cada uno.
            <template v-if="!e.mi_email_valido"><br><b>Ojo:</b> tu usuario ({{ e.mi_email }}) no es un mail real; pedile a la dueña que lo cambie para recibir recordatorios.</template></p>
          <button class="btn primary" :disabled="ocupado" @click="conectar">{{ ocupado ? 'Abriendo Google…' : 'Conectar mi Google' }}</button>
        </template>

        <h3>Cuenta del salón</h3>
        <p v-if="e.salon" class="hint">Recordatorios y turnos de quien no conectó su Google salen de <b>{{ e.salon.email }}</b> ({{ e.salon.usuario }}).
          A cada profesional le llega la invitación y el recordatorio a su mail registrado.</p>
        <p v-else class="hint">Todavía no hay. La conecta la dueña (o encargada) con "Conectar mi Google": desde ahí se mandan los recordatorios por Gmail.</p>
        <div class="row">
          <button v-if="s.puede('agenda.configurar')" class="btn" @click="sincronizar">Reenviar turnos próximos a Google</button>
          <button v-if="e.salon && s.puede('agenda.configurar')" class="btn" @click="probarMail">Mandarme un mail de prueba</button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.google{position:relative}
.chip-google{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--line);background:#fff;border-radius:999px;padding:6px 12px 6px 6px;cursor:pointer;font:inherit;color:var(--ink)}
.chip-google .g{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-weight:700;color:#fff;background:#9aa0a6;font-size:13px}
.chip-google.ok .g{background:#1a73e8}
.chip-google.mal .g{background:var(--bad)}
.panel-google{position:absolute;right:0;top:calc(100% + 6px);z-index:20;width:min(420px,92vw);box-shadow:0 8px 30px rgba(0,0,0,.12)}
@media (max-width:640px){.panel-google{position:fixed;left:4vw;right:4vw;top:auto;width:auto}}
</style>
