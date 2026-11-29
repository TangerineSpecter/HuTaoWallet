<script setup lang="ts">
defineProps<{
  title: string;
  subtitle?: string;
}>();
</script>

<template>
  <section class="wallet-panel">
    <div class="wallet-panel__head">
      <div class="wallet-panel__title">
        <h2>{{ title }}</h2>
        <span v-if="subtitle" class="tnum">{{ subtitle }}</span>
      </div>
      <slot name="actions" />
    </div>
    <slot />
  </section>
</template>
