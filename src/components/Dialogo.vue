<script setup>
import { nextTick, watch, ref } from 'vue';
import { dialogo, cerrarDialogo } from '../lib/dialogo';

const form = ref(null);
watch(() => dialogo.abierto, async (a) => {
  if (!a) return;
  await nextTick();
  (form.value?.querySelector('input,select') || form.value?.querySelector('button.primary'))?.focus();
});
function aceptar() {
  if (!dialogo.campos.length) return cerrarDialogo(true);
  cerrarDialogo(Object.fromEntries(dialogo.campos.map((c) => [c.nombre, c.tipo === 'number' ? parseFloat(c.valor) : c.valor])));
}
const cancelar = () => cerrarDialogo(dialogo.campos.length ? null : false);
</script>

<template>
  <div v-if="dialogo.abierto" class="modal-fondo" style="z-index:60" @mousedown.self="cancelar">
    <form ref="form" class="modal" style="max-width:420px" @submit.prevent="aceptar" @keydown.esc="cancelar">
      <h2>{{ dialogo.titulo }}</h2>
      <p v-if="dialogo.texto" style="margin:0 0 8px;white-space:pre-line">{{ dialogo.texto }}</p>
      <label v-for="c in dialogo.campos" :key="c.nombre" class="field" style="margin-top:8px">
        <span>{{ c.label }}</span>
        <select v-if="c.opciones" v-model="c.valor"><option v-for="o in c.opciones" :key="o" :value="o">{{ o }}</option></select>
        <input v-else v-model="c.valor" :type="c.tipo" :placeholder="c.placeholder" :step="c.tipo === 'number' ? 'any' : undefined" class="w">
      </label>
      <div class="acciones">
        <button v-if="dialogo.cancelar" type="button" class="btn" @click="cancelar">{{ dialogo.cancelar }}</button>
        <button class="btn primary" :style="dialogo.peligro ? { background: 'var(--bad)', borderColor: 'var(--bad)' } : null">{{ dialogo.ok }}</button>
      </div>
    </form>
  </div>
</template>
