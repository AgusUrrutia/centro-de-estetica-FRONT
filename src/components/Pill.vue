<script setup>
// Pill de margen: verde si alcanza el objetivo, amarillo si no, rojo si pierde plata.
import { useSesion } from '../stores/sesion';
import { pct, claseMargen } from '../lib/formato';
defineProps({ margen: { type: Number, default: null } });
const s = useSesion();
</script>

<template>
  <span v-if="margen == null" class="pill muted">sin precio</span>
  <span v-else class="pill" :class="claseMargen(margen, s.margenObjetivo)">{{ pct(margen) }}</span>
</template>
