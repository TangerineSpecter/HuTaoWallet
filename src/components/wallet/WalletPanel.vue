<script setup lang="ts">
withDefaults(defineProps<{
  title: string;
  tone?: "purple" | "sky" | "cyan" | "orange";
}>(), { tone: "purple" });
</script>

<template>
  <section class="wallet-panel">
    <div class="wallet-panel__header">
      <h2 :data-color="tone">{{ title }}</h2>
      <slot name="actions" />
    </div>
    <slot />
  </section>
</template>
