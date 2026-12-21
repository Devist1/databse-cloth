<template>
  <img v-if="src" :src="src" :alt="alt" loading="lazy" />
  <div v-else class="placeholder-frame">
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 12C24 9.8 25.8 8 28 8C30.2 8 32 9.8 32 12C32 13.7 30.9 15.1 29.4 15.7L24 18V20" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M24 20L7 32.5C5.9 33.3 6.5 35 7.9 35H40.1C41.5 35 42.1 33.3 41 32.5L24 20Z" stroke-width="1.3" stroke-linejoin="round"/>
    </svg>
    <span>No Photo</span>
  </div>
</template>

<script setup>
defineProps({
  src: {
    type: String,
    default: ''
  },
  alt: {
    type: String,
    default: ''
  }
});
</script>
