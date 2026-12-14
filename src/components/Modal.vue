<script setup>
// Ventana modal simple. Uso: <Modal v-if="abierto" titulo="..." @cerrar="abierto=false"> ... <template #acciones>...</template></Modal>
defineProps({ titulo: String, ancho: Boolean });
const emit = defineEmits(['cerrar']);
</script>

<template>
  <div class="modal-fondo" @mousedown.self="emit('cerrar')" @keydown.esc="emit('cerrar')">
    <div class="modal" :class="{ ancho }" role="dialog">
      <div class="row"><h2>{{ titulo }}</h2><div class="spacer"></div><button class="icon" title="Cerrar" @click="emit('cerrar')">✕</button></div>
      <slot />
      <div v-if="$slots.acciones" class="acciones"><slot name="acciones" /></div>
    </div>
  </div>
</template>
