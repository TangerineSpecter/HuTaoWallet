<script setup lang="ts">
import { Calendar, CreditCard, Money, PieChart, Setting } from "@element-plus/icons-vue";

defineProps<{
  title: string;
  description: string;
  icon: keyof typeof icons;
  scope?: string;
}>();

const icons = { Calendar, CreditCard, Money, PieChart, Setting };
</script>

<template>
  <div class="wallet-page">
    <header class="wallet-page__header">
      <div class="wallet-page__heading">
        <el-icon class="wallet-page__icon" aria-hidden="true">
          <component :is="icons[icon]" />
        </el-icon>
        <div>
          <h1>{{ title }}</h1>
          <p>{{ description }}</p>
        </div>
      </div>
      <div class="wallet-page__scope">
        <span v-if="scope">{{ scope }}</span>
        <span class="wallet-page__demo">示例数据</span>
      </div>
    </header>
    <slot />
  </div>
</template>

<style lang="scss" src="@/styles/wallet-pages.scss"></style>
