<script setup lang="ts">
defineProps<{
  title: string;
  description: string;
  scope?: string;
}>();
</script>

<template>
  <div class="wallet-page">
    <header class="wallet-context">
      <div class="wallet-context__left">
        <h1>{{ title }}</h1>
        <span class="wallet-context__desc">{{ description }}</span>
      </div>
      <div class="wallet-context__right">
        <span v-if="scope" class="wallet-scope-pill tnum">
          <span class="wallet-scope-dot" aria-hidden="true" />
          <span>{{ scope }}</span>
        </span>
        <slot name="actions" />
      </div>
    </header>
    <slot />
  </div>
</template>

<style lang="scss" src="@/styles/wallet-pages.scss"></style>
