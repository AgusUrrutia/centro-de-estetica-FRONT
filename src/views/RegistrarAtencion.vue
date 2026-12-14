<script setup>
// Formulario principal de las empleadas: qué tratamiento hizo, qué material usó (precargado con la receta),
// cliente, cobro y medio de pago. Al guardar, la API descuenta el stock.
import { ref, computed, onMounted } from 'vue';
import { useSesion } from '../stores/sesion';
import { get, post } from '../lib/api';
import { intentar, toast, mostrarError } from '../lib/ui';
import { fmt, num, porCategoria, MEDIOS_PAGO, singular } from '../lib/formato';
import ElegirCliente from '../components/ElegirCliente.vue';

const s = useSesion();
const tratamientos = ref([]);
const productos = ref([]);
const empleados = ref([]);
const buscar = ref('');

const t = ref(null);           // tratamiento elegido
const lineas = ref([]);        // [{producto_id, nombre, medida, cantidad, stock}]
const cliente = ref(null);
const precio = ref(0);
const medio = ref('efectivo');
const notas = ref('');
const usuarioId = ref(null);
const agregar = ref('');
const guardando = ref(false);
const avisos = ref([]);

onMounted(async () => {
  await intentar(async () => {
    [tratamientos.value, productos.value] = await Promise.all([get('/tratamientos'), get('/productos')]);
    if (s.puede('usuarios.gestionar')) empleados.value = (await get('/usuarios?activos=1')).filter((u) => u.rol !== 'superadmin');
  });
  usuarioId.value = s.usuario.id;
});

const grupos = computed(() => {
  const q = buscar.value.toLowerCase();
  return porCategoria(tratamientos.value.filter((x) => !q || `${x.nombre} ${x.categoria}`.toLowerCase().includes(q)));
});
const productosDisponibles = computed(() => productos.value.filter((p) => !lineas.value.some((l) => l.producto_id === p.id)));

async function elegir(x) {
  t.value = x;
  precio.value = x.precio || 0;
  avisos.value = [];
  const receta = await intentar(() => get(`/tratamientos/${x.id}/receta`));
  lineas.value = (receta || []).map((r) => ({ ...r }));
}
function paso(l, d) {
  l.cantidad = Math.max(0, Math.round(((+l.cantidad || 0) + d) * 100) / 100);
}
function agregarProducto() {
  const p = productos.value.find((x) => x.id === Number(agregar.value));
  if (p) lineas.value.push({ producto_id: p.id, nombre: p.nombre, medida: p.medida, presentacion: p.presentacion, cantidad: 1, stock: p.stock });
  agregar.value = '';
}
function reiniciar() {
  t.value = null; lineas.value = []; cliente.value = null; notas.value = ''; medio.value = 'efectivo'; usuarioId.value = s.usuario.id;
}

async function guardar() {
  guardando.value = true;
  try {
    const r = await post('/atenciones', {
      tratamiento_id: t.value.id,
      usuario_id: usuarioId.value,
      cliente_id: cliente.value?.id ?? null,
      precio_cobrado: precio.value,
      descuento: Math.max(0, (t.value.precio || 0) - precio.value),
      medio_pago: medio.value,
      notas: notas.value || null,
      productos: lineas.value.filter((l) => +l.cantidad > 0).map((l) => ({ producto_id: l.producto_id, cantidad: +l.cantidad })),
    });
    toast(`Atención registrada: ${r.tratamiento}`);
    avisos.value = r.avisos || [];
    reiniciar();
    productos.value = await get('/productos'); // stock actualizado
  } catch (e) {
    mostrarError(e);
  } finally {
    guardando.value = false;
  }
}
</script>

<template>
  <div v-for="a in avisos" :key="a" class="aviso">⚠ {{ a }}</div>

  <!-- Paso 1: elegir tratamiento -->
  <div v-if="!t" class="card">
    <h2>¿Qué tratamiento hiciste?</h2>
    <input v-model="buscar" class="w" placeholder="Buscar…" style="margin:8px 0">
    <template v-for="[cat, lista] in grupos" :key="cat">
      <div class="hint" style="margin:12px 0 6px;font-weight:650;color:var(--accent)">{{ cat }}</div>
      <div class="opciones">
        <button v-for="x in lista" :key="x.id" class="opcion" @click="elegir(x)">
          {{ x.nombre }} <span v-if="x.tipo === 'combo'" class="pill combo">Combo</span>
          <small>{{ x.precio ? fmt(x.precio) : 'sin precio' }}</small>
        </button>
      </div>
    </template>
  </div>

  <!-- Paso 2: detalle -->
  <div v-else class="card">
    <div class="row">
      <div><h2>{{ t.nombre }}</h2><p class="hint">{{ t.categoria }}</p></div>
      <div class="spacer"></div><button class="btn" @click="reiniciar">Cambiar</button>
    </div>

    <h3>Material usado</h3>
    <p class="hint">Viene cargado con lo habitual. Corregí si usaste más o menos.</p>
    <div class="lineas">
      <div v-for="(l, i) in lineas" :key="l.producto_id" class="linea">
        <div class="nombre">{{ l.nombre }}<small>Stock: {{ num(l.stock, 2) }} {{ (l.presentacion || 'envases').toLowerCase() }}</small></div>
        <div class="stepper">
          <button type="button" @click="paso(l, -1)">−</button>
          <input v-model="l.cantidad" type="number" min="0" step="0.1" inputmode="decimal">
          <button type="button" @click="paso(l, 1)">+</button>
        </div>
        <span style="min-width:60px">{{ l.cantidad == 1 ? singular(l.medida) : l.medida }}</span>
        <button class="icon" title="Quitar" @click="lineas.splice(i, 1)">✕</button>
      </div>
    </div>
    <select v-model="agregar" style="margin-top:8px;max-width:100%" @change="agregarProducto">
      <option value="">+ Agregar otro producto…</option>
      <option v-for="p in productosDisponibles" :key="p.id" :value="p.id">{{ p.nombre }}</option>
    </select>

    <h3>Cliente (opcional)</h3>
    <ElegirCliente v-model="cliente" />

    <h3>Cobro</h3>
    <div class="grid">
      <label class="field"><span>Precio cobrado{{ t.precio ? ` (lista ${fmt(t.precio)})` : '' }}</span>
        <input v-model.number="precio" type="number" min="0" step="100" inputmode="numeric"></label>
      <label v-if="empleados.length" class="field"><span>Atendió</span>
        <select v-model="usuarioId"><option v-for="u in empleados" :key="u.id" :value="u.id">{{ u.nombre }} {{ u.apellido || '' }}</option></select></label>
    </div>
    <div class="chips" style="margin-top:10px">
      <button v-for="[k, txt] in MEDIOS_PAGO" :key="k" type="button" :class="{ on: medio === k }" @click="medio = k">{{ txt }}</button>
    </div>
    <label class="field" style="margin-top:10px"><span>Notas</span><input v-model="notas" maxlength="255"></label>

    <div class="barra-guardar">
      <b>{{ fmt(precio) }}</b><div class="spacer"></div>
      <button class="btn primary" :disabled="guardando" @click="guardar">{{ guardando ? 'Guardando…' : 'Registrar atención' }}</button>
    </div>
  </div>
</template>
