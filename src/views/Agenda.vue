<script setup>
// Agenda: calendario de turnos (día / semana / mes / lista) con las atenciones ya registradas.
//  - Tocar o arrastrar sobre un horario libre → turno nuevo. Tocar un turno → editarlo.
//  - Arrastrar un turno lo mueve; estirarlo cambia la duración.
//  - Desde un turno se registra la atención (precarga tratamiento, clienta y profesional).
//  - Si el salón conectó Google, cada cambio se copia a Google Calendar (lo hace la API).
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import FullCalendar from '@fullcalendar/vue3';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import esLocale from '@fullcalendar/core/locales/es';
import { useSesion } from '../stores/sesion';
import { get, post, put, del, qs } from '../lib/api';
import { intentar, toast, mostrarError } from '../lib/ui';
import { confirmar } from '../lib/dialogo';
import { fmt, hoy, porCategoria } from '../lib/formato';
import Modal from '../components/Modal.vue';
import ElegirCliente from '../components/ElegirCliente.vue';
import ConexionGoogle from '../components/ConexionGoogle.vue';

const s = useSesion();
const route = useRoute();
const router = useRouter();
const cal = ref(null);
const google = ref(null);
const profesionales = ref([]);
const tratamientos = ref([]);
const filtro = ref(s.usuario.rol === 'empleado' ? s.usuario.id : 0); // 0 = todas
const verAtenciones = ref(true);
const angosto = window.innerWidth < 700;

const ESTADOS = [['reservado', 'Reservado'], ['confirmado', 'Confirmado'], ['atendido', 'Atendido'], ['ausente', 'No vino'], ['cancelado', 'Cancelado']];
const DURACIONES = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240];

// ---- Fechas: FullCalendar trabaja con Date locales; la API con 'YYYY-MM-DD HH:MM:SS' ----
const z = (n) => String(n).padStart(2, '0');
const aTexto = (d) => `${hoy(d)} ${z(d.getHours())}:${z(d.getMinutes())}:00`;
const aDate = (t) => new Date(t.replace(' ', 'T'));
const minutosEntre = (a, b) => Math.round((aDate(b) - aDate(a)) / 60000);
const esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const color = (id) => profesionales.value.find((p) => p.id === id)?.color_agenda || null;

onMounted(async () => {
  await intentar(async () => {
    [profesionales.value, tratamientos.value] = await Promise.all([get('/turnos/profesionales'), get('/tratamientos')]);
  });
  // Vuelta de Google (web): se completa la conexión con la sesión de este navegador y su secreto de un solo uso
  if (route.query.google_code) {
    const nonce = sessionStorage.getItem('estetica-google-nonce') || '';
    sessionStorage.removeItem('estetica-google-nonce');
    const { google_code: code, google_state: state } = route.query;
    router.replace({ query: {} });
    const r = await intentar(() => post('/google/completar', { code, state, nonce }));
    if (r) { toast(`Google conectado: ${r.email}`); google.value?.cargar(); recargar(); }
    return;
  }
  if (route.query.google) {
    const ok = route.query.google === 'ok';
    toast(ok ? `Google conectado${route.query.detalle ? `: ${route.query.detalle}` : ''}` : route.query.detalle || 'No se pudo conectar Google', !ok);
    router.replace({ query: {} });
    if (ok) google.value?.cargar();
  }
});
watch([filtro, verAtenciones], () => recargar());
const recargar = () => cal.value?.getApi().refetchEvents();

async function eventos(info, ok, mal) {
  const desde = hoy(info.start);
  const hasta = hoy(new Date(info.end.getTime() - 1));
  try {
    const [turnos, atenciones] = await Promise.all([
      get('/turnos' + qs({ desde, hasta, usuario_id: filtro.value || undefined })),
      verAtenciones.value && s.puede('atenciones.registrar') ? get('/atenciones' + qs({ desde, hasta, limit: 1000, usuario_id: filtro.value || undefined })) : [],
    ]);
    ok([
      ...turnos.map((t) => ({
        id: `t${t.id}`, start: t.inicio.replace(' ', 'T'), end: t.fin.replace(' ', 'T'),
        title: [t.tratamiento || 'Turno', t.cliente].filter(Boolean).join(' · '),
        backgroundColor: t.color || 'var(--accent)', borderColor: t.color || 'var(--accent)',
        classNames: [`t-${t.estado}`], editable: !['atendido', 'cancelado'].includes(t.estado),
        extendedProps: { tipo: 'turno', t },
      })),
      // Atenciones sueltas (las que vienen de un turno ya se ven en el turno "Atendido")
      ...atenciones.filter((a) => !a.turno_id && a.estado === 'registrada').map((a) => ({
        id: `a${a.id}`, start: a.fecha.replace(' ', 'T'), end: new Date(aDate(a.fecha).getTime() + 30 * 60000),
        title: `✓ ${[a.tratamiento, a.cliente].filter(Boolean).join(' · ')}`, classNames: ['ev-atencion'], editable: false,
        extendedProps: { tipo: 'atencion', a },
      })),
    ]);
  } catch (e) {
    mostrarError(e);
    mal(e);
  }
}

// Contenido de cada turno en día/semana: hora, qué y quién
function contenido(arg) {
  if (arg.view.type.startsWith('list') || arg.view.type === 'dayGridMonth') return true; // formato normal
  const x = arg.event.extendedProps;
  const quien = x.tipo === 'turno' ? x.t.profesional : x.a.empleado;
  return { html: `<div class="ev"><b>${esc(arg.timeText)}</b> ${esc(arg.event.title)}${quien && !filtro.value ? `<small>${esc(quien)}</small>` : ''}</div>` };
}

// ---- Formulario de turno ----
const f = ref(null);
const guardando = ref(false);
const gruposTrat = computed(() => porCategoria(tratamientos.value));

function nuevo(inicio, fin) {
  const ini = inicio || (() => { const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); return d; })();
  f.value = {
    id: null, fecha: hoy(ini), hora: `${z(ini.getHours())}:${z(ini.getMinutes())}`,
    // Arrastrar más de un casillero (30 min) fija la duración; un toque simple toma la del tratamiento
    dur: fin ? Math.round((fin - ini) / 60000) : 60, durManual: !!fin && fin - ini > 30 * 60000,
    tratamiento_id: '', cliente: null, usuario_id: filtro.value || (s.usuario.rol === 'empleado' ? s.usuario.id : ''), estado: 'reservado', notas: '',
  };
}
function editar(t) {
  f.value = {
    id: t.id, fecha: t.inicio.slice(0, 10), hora: t.inicio.slice(11, 16), dur: minutosEntre(t.inicio, t.fin), durManual: true,
    tratamiento_id: t.tratamiento_id || '', usuario_id: t.usuario_id || '', estado: t.estado, notas: t.notas || '',
    cliente: t.cliente_id ? { id: t.cliente_id, nombre: t.cliente, apellido: '', telefono: t.cliente_telefono } : null,
    google: t.google, t,
  };
}
watch(() => f.value?.tratamiento_id, (id) => {
  const t = tratamientos.value.find((x) => x.id === Number(id));
  if (f.value && t?.duracion_min && !f.value.durManual) f.value.dur = t.duracion_min;
});
const duraciones = computed(() => [...new Set([...DURACIONES, f.value?.dur].filter(Boolean))].sort((a, b) => a - b));
const finTexto = computed(() => {
  if (!f.value?.fecha || !f.value.hora) return '';
  const d = new Date(`${f.value.fecha}T${f.value.hora}:00`);
  d.setMinutes(d.getMinutes() + Number(f.value.dur || 60));
  return `${z(d.getHours())}:${z(d.getMinutes())}`;
});

function avisar(r) {
  for (const a of r.avisos || []) toast(a, true);
  if (r.google?.error) toast(`No se pudo copiar a Google: ${r.google.error}`, true);
}

async function guardar() {
  const x = f.value;
  if (!x.fecha || !x.hora) return toast('Elegí día y hora', true);
  const ini = new Date(`${x.fecha}T${x.hora}:00`);
  const body = {
    inicio: aTexto(ini), fin: aTexto(new Date(ini.getTime() + Number(x.dur || 60) * 60000)),
    tratamiento_id: x.tratamiento_id || null, cliente_id: x.cliente?.id ?? null, usuario_id: x.usuario_id || null,
    estado: x.estado, notas: x.notas || null,
  };
  guardando.value = true;
  try {
    const r = x.id ? await put(`/turnos/${x.id}`, body) : await post('/turnos', body);
    if (!r.avisos?.length && !r.google?.error) toast(x.id ? 'Turno actualizado' : 'Turno agendado');
    avisar(r);
    f.value = null;
    recargar();
  } catch (e) {
    mostrarError(e);
  } finally {
    guardando.value = false;
  }
}
async function eliminar() {
  if (!(await confirmar('¿Eliminar este turno? Si preferís dejar registro, marcalo como "Cancelado".', { ok: 'Eliminar', peligro: true }))) return;
  if (await intentar(() => del(`/turnos/${f.value.id}`), 'Turno eliminado')) { f.value = null; recargar(); }
}
// Recordatorio por mail (lo manda la API desde el Gmail del salón)
const pendiente = computed(() => f.value?.id && ['reservado', 'confirmado'].includes(f.value.t?.estado));
const recordatorio = computed(() => {
  const t = f.value?.t;
  if (!t) return '';
  if (t.recordatorio_enviado_en === 'enviando') return 'Enviando…';
  if (t.recordatorio_enviado_en) return `Enviado el ${t.recordatorio_enviado_en.slice(8, 10)}/${t.recordatorio_enviado_en.slice(5, 7)} a las ${t.recordatorio_enviado_en.slice(11, 16)}${t.recordatorio_a?.length ? ` a ${t.recordatorio_a.join(', ')}` : ''}`;
  return t.recordatorio_error ? `No se pudo mandar: ${t.recordatorio_error}` : 'Pendiente: sale el día anterior a las 18 h';
});
const enviando = ref(false);
async function enviarRecordatorio() {
  if ((f.value.cliente?.id ?? null) !== (f.value.t.cliente_id ?? null)) return toast('Guardá los cambios del turno antes de mandar el recordatorio', true);
  enviando.value = true;
  try {
    const r = await post(`/turnos/${f.value.id}/recordatorio`);
    const x = r.recordatorio;
    if (x.enviados) toast(`Recordatorio enviado a ${x.a.join(', ')}`);
    else toast(x.detalle?.length ? `No se pudo mandar: ${x.detalle.join(' · ')}` : 'Nadie para avisar: ni la profesional ni la clienta tienen un mail real cargado', true);
    if (x.detalle?.length && x.enviados) toast(`Falló: ${x.detalle.join(' · ')}`, true);
    if (x.clientas_desactivado) toast('A la clienta no se le manda: activá "Recordatorio a las clientas" en Configuración', true);
    f.value.t = r; f.value.google = r.google;
    recargar();
  } catch (e) {
    mostrarError(e);
  } finally {
    enviando.value = false;
  }
}
function registrarAtencion() {
  router.push({ path: '/atencion', query: { turno: f.value.id } });
}
// Link de WhatsApp a la clienta con lo que está cargado en el formulario (aunque no se haya guardado)
const whatsapp = computed(() => {
  const x = f.value;
  const tel = (x?.cliente?.telefono || '').replace(/\D/g, '');
  if (!tel) return null;
  const num = tel.startsWith('54') ? tel : `549${tel.replace(/^0/, '').replace(/^(\d{2,4})15/, '$1')}`;
  const trat = tratamientos.value.find((t) => t.id === Number(x.tratamiento_id))?.nombre;
  const txt = `Hola ${x.cliente.nombre?.split(' ')[0] || ''}! Te recordamos tu turno de ${trat || 'estética'} el ${x.fecha.slice(8, 10)}/${x.fecha.slice(5, 7)} a las ${x.hora} en ${s.salon?.nombre || 'el salón'}.`;
  return `https://wa.me/${num}?text=${encodeURIComponent(txt)}`;
});

// ---- Mover / estirar con el mouse o el dedo ----
async function mover(info) {
  const t = info.event.extendedProps.t;
  try {
    const r = await put(`/turnos/${t.id}`, { inicio: aTexto(info.event.start), fin: aTexto(info.event.end || new Date(info.event.start.getTime() + minutosEntre(t.inicio, t.fin) * 60000)) });
    toast(`Turno movido a las ${r.inicio.slice(11, 16)}`);
    avisar(r);
    recargar();
  } catch (e) {
    mostrarError(e);
    info.revert();
  }
}

// ---- Detalle de una atención (solo lectura) ----
const atencion = ref(null);

const opciones = computed(() => ({
  plugins: [dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin],
  locale: esLocale,
  initialView: angosto ? 'timeGridDay' : 'timeGridWeek',
  headerToolbar: angosto ? { left: 'prev,next', center: 'title', right: 'today' } : { left: 'prev,next today', center: 'title', right: 'timeGridDay,timeGridWeek,dayGridMonth,listWeek' },
  footerToolbar: angosto ? { center: 'timeGridDay,timeGridWeek,dayGridMonth,listWeek' } : false,
  buttonText: { today: 'Hoy', day: 'Día', week: 'Semana', month: 'Mes', list: 'Lista' },
  height: 'auto',
  slotMinTime: '07:00:00', slotMaxTime: '23:00:00', scrollTime: '08:00:00',
  slotDuration: '00:30:00', snapDuration: '00:15:00', slotLabelFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
  eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
  allDaySlot: false, nowIndicator: true, firstDay: 1, dayMaxEvents: 4,
  businessHours: { daysOfWeek: [1, 2, 3, 4, 5, 6], startTime: '09:00', endTime: '20:00' },
  selectable: s.puede('turnos.gestionar'), selectMirror: true, selectLongPressDelay: 250, eventLongPressDelay: 350,
  editable: s.puede('turnos.gestionar'),
  events: eventos,
  eventContent: contenido,
  // En la vista Mes no hay horas: el turno arranca a las 10 (select cubre clic y arrastre; dateClick no hace falta)
  select: (i) => {
    if (i.view.type === 'dayGridMonth') { const d = new Date(i.start); d.setHours(10); nuevo(d); } else nuevo(i.start, i.end);
    i.view.calendar.unselect();
  },
  eventClick: (i) => { const x = i.event.extendedProps; if (x.tipo === 'turno') editar(x.t); else atencion.value = x.a; },
  eventDrop: mover,
  eventResize: mover,
}));

</script>

<template>
  <div class="card cabecera">
    <div class="row">
      <div><h2>Agenda</h2><p class="hint" style="margin:0">Tocá un horario para agendar · arrastrá un turno para moverlo</p></div>
      <div class="spacer"></div>
      <ConexionGoogle ref="google" @cambio="recargar" />
      <button v-if="s.puede('turnos.gestionar')" class="btn primary" @click="nuevo()">+ Turno</button>
    </div>
    <div class="row" style="margin-top:10px">
      <div class="chips">
        <button :class="{ on: !filtro }" @click="filtro = 0">Todas</button>
        <button v-for="p in profesionales" :key="p.id" :class="{ on: filtro === p.id }" @click="filtro = p.id">
          <i class="punto" :style="{ background: p.color_agenda || 'var(--accent)' }"></i>{{ p.nombre }}{{ p.id === s.usuario.id ? ' (yo)' : '' }}
        </button>
      </div>
      <div class="spacer"></div>
      <label v-if="s.puede('atenciones.registrar')" class="hint" style="margin:0;display:flex;gap:6px;align-items:center"><input v-model="verAtenciones" type="checkbox"> Ver atenciones registradas</label>
    </div>
    <div class="leyenda hint">
      <span><i class="caja reservado"></i>Reservado</span><span><i class="caja"></i>Confirmado</span><span><i class="caja atendido"></i>Atendido</span>
      <span><i class="caja cancelado"></i>Cancelado / no vino</span><span v-if="verAtenciones"><i class="caja atencion"></i>Atención sin turno</span>
    </div>
  </div>

  <div class="card calendario"><FullCalendar ref="cal" :options="opciones" /></div>

  <Modal v-if="f" :titulo="f.id ? 'Turno' : 'Nuevo turno'" @cerrar="f = null">
    <div class="grid">
      <label class="field"><span>Día</span><input v-model="f.fecha" type="date" required></label>
      <label class="field"><span>Hora</span><input v-model="f.hora" type="time" step="300" required></label>
      <label class="field"><span>Duración (termina {{ finTexto }})</span>
        <select v-model.number="f.dur" @change="f.durManual = true"><option v-for="d in duraciones" :key="d" :value="d">{{ d < 60 ? `${d} min` : `${Math.floor(d / 60)} h${d % 60 ? ` ${d % 60} min` : ''}` }}</option></select></label>
    </div>
    <div class="grid" style="margin-top:10px">
      <label class="field"><span>Tratamiento</span>
        <select v-model="f.tratamiento_id">
          <option value="">— Sin especificar —</option>
          <optgroup v-for="[cat, lista] in gruposTrat" :key="cat" :label="cat">
            <option v-for="t in lista" :key="t.id" :value="t.id">{{ t.nombre }}{{ t.precio ? ` · ${fmt(t.precio)}` : '' }}{{ t.duracion_min ? ` · ${t.duracion_min} min` : '' }}</option>
          </optgroup>
        </select></label>
      <label class="field"><span>Atiende</span>
        <select v-model="f.usuario_id">
          <option value="">— Sin asignar —</option>
          <option v-for="p in profesionales" :key="p.id" :value="p.id">{{ p.nombre }} {{ p.apellido || '' }}</option>
        </select></label>
    </div>
    <h3>Clienta</h3>
    <ElegirCliente v-model="f.cliente" />
    <h3>Estado</h3>
    <div class="chips"><button v-for="[k, txt] in ESTADOS" :key="k" type="button" :class="{ on: f.estado === k }" @click="f.estado = k">{{ txt }}</button></div>
    <label class="field" style="margin-top:10px"><span>Notas</span><input v-model="f.notas" maxlength="255" placeholder="Ej.: trae diseño, alergia a…"></label>
    <p v-if="f.google" class="hint" style="margin:10px 0 0">
      <template v-if="f.google.error"><span class="pill bad">Google</span> {{ f.google.error }}</template>
      <template v-else-if="f.google.sincronizado"><span class="pill ok">Google Calendar</span> copiado a {{ f.google.email }}</template>
    </p>
    <div v-if="pendiente" class="recordatorio">
      <p class="hint" style="margin:0"><span class="pill">Recordatorio por mail</span> {{ recordatorio }}</p>
      <p v-if="f.t.cliente_email && !s.salon?.recordar_clientes" class="hint" style="margin:4px 0 0">
        A las clientas no se les manda: {{ s.puede('salon.editar') ? 'activalo' : 'la dueña lo activa' }} en Configuración → "Recordatorio a las clientas".
      </p>
      <button class="btn" type="button" style="margin-top:6px" :disabled="enviando" @click="enviarRecordatorio">{{ enviando ? 'Enviando…' : f.t.recordatorio_enviado_en ? 'Volver a enviar recordatorio' : 'Enviar recordatorio ahora' }}</button>
    </div>
    <template #acciones>
      <button v-if="f.id" class="btn danger" @click="eliminar">Eliminar</button>
      <a v-if="whatsapp" class="btn" :href="whatsapp" target="_blank" rel="noopener">WhatsApp</a>
      <div class="spacer"></div>
      <button v-if="f.id && ['reservado', 'confirmado'].includes(f.t?.estado) && s.puede('atenciones.registrar')" class="btn" @click="registrarAtencion">Registrar atención</button>
      <button class="btn primary" :disabled="guardando" @click="guardar">{{ guardando ? 'Guardando…' : f.id ? 'Guardar' : 'Agendar' }}</button>
    </template>
  </Modal>

  <Modal v-if="atencion" titulo="Atención registrada" @cerrar="atencion = null">
    <p><b>{{ atencion.tratamiento }}</b> · {{ atencion.fecha.slice(8, 10) }}/{{ atencion.fecha.slice(5, 7) }} {{ atencion.fecha.slice(11, 16) }} h</p>
    <p class="hint">Atendió {{ atencion.empleado || '—' }}{{ atencion.cliente ? ` · Clienta: ${atencion.cliente}` : '' }} · Cobrado {{ fmt(atencion.precio_cobrado) }}</p>
    <template #acciones><RouterLink to="/atenciones" class="btn">Ver atenciones</RouterLink></template>
  </Modal>
</template>

<style scoped>
.recordatorio{margin-top:10px;padding:10px 12px;border:1px solid var(--line, #eee);border-radius:10px;background:#fcfafb}
.cabecera{padding-bottom:10px}
.punto{display:inline-block;width:10px;height:10px;border-radius:50%}
.leyenda{display:flex;gap:14px;flex-wrap:wrap;margin:10px 0 0;font-size:12px}
.leyenda span{display:flex;gap:5px;align-items:center}
.caja{display:inline-block;width:14px;height:10px;border-radius:3px;background:var(--accent)}
.caja.reservado{background:repeating-linear-gradient(45deg,var(--accent),var(--accent) 3px,var(--accent-soft) 3px,var(--accent-soft) 6px)}
.caja.atendido{background:var(--accent);opacity:.45}
.caja.cancelado{background:#cfc6ca}
.caja.atencion{background:var(--ok-soft);border:1px solid var(--ok)}
.calendario{padding:10px}
a.btn{text-decoration:none;display:inline-block;border:1px solid var(--line);background:#fff;padding:7px 12px;border-radius:8px;color:var(--ink)}
</style>

<style>
/* FullCalendar con los colores de la marca */
.calendario .fc{--fc-border-color:var(--line);--fc-today-bg-color:#fdf5f8;--fc-now-indicator-color:var(--bad);--fc-button-bg-color:#fff;--fc-button-text-color:var(--ink);
  --fc-button-border-color:var(--line);--fc-button-hover-bg-color:var(--accent-soft);--fc-button-hover-border-color:var(--accent);--fc-button-active-bg-color:var(--accent);
  --fc-button-active-border-color:var(--accent);--fc-event-border-color:var(--accent);--fc-highlight-color:var(--accent-soft);--fc-non-business-color:rgba(240,234,237,.45);font-size:13px}
.calendario .fc .fc-button{text-transform:none;font-weight:500;box-shadow:none!important;padding:5px 10px}
.calendario .fc .fc-button-active{color:#fff}
.calendario .fc .fc-toolbar-title{font-size:17px;font-weight:650}
.calendario .fc .fc-toolbar-title::first-letter{text-transform:uppercase}
.calendario .fc .fc-col-header-cell-cushion{text-transform:capitalize;color:var(--muted);text-decoration:none}
.calendario .fc a{color:inherit;text-decoration:none}
.calendario .fc-timegrid-event{border-radius:6px;padding:1px 3px}
.calendario .fc .ev{line-height:1.25;overflow:hidden}
.calendario .fc .ev small{display:block;opacity:.85}
.calendario .fc .t-reservado{background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.0) 0 6px,rgba(255,255,255,.28) 6px 12px)}
.calendario .fc .t-atendido{opacity:.5}
.calendario .fc .t-cancelado,.calendario .fc .t-ausente{background:#e4dde0!important;border-color:#cfc6ca!important;color:var(--muted)!important;text-decoration:line-through}
.calendario .fc .t-cancelado .fc-event-main,.calendario .fc .t-ausente .fc-event-main{color:var(--muted)}
.calendario .fc .ev-atencion{background:var(--ok-soft)!important;border-color:var(--ok)!important}
.calendario .fc .ev-atencion .fc-event-main,.calendario .fc .ev-atencion .fc-event-title{color:var(--ok)!important}
.calendario .fc-daygrid-dot-event .fc-event-title{font-weight:500}
@media (max-width:700px){
  .calendario{padding:6px;margin-left:-8px;margin-right:-8px}
  .calendario .fc .fc-toolbar-title{font-size:15px}
  .calendario .fc .fc-toolbar.fc-footer-toolbar{margin-top:8px}
}
</style>
