<template>
  <div class="mobile-nav">
    <router-link
      v-for="item in menus"
      :key="item.key"
      :to="{ name: item.key }"
      class="mobile-nav__item"
      :class="{ 'is-active': route.name === item.key }"
    >
      <component :is="iconMap[item.key]" theme="outline" size="18" :stroke-width="3.2" aria-hidden="true" />
      <span>{{ item.name }}</span>
    </router-link>
  </div>
</template>

<script setup lang="ts">
import { type Component } from "vue";
import { useRoute } from "vue-router";
import {
  Home,
  BankCard,
  Wallet,
  CalendarThree,
  ChartPie,
  SettingTwo,
  Info,
} from "@icon-park/vue-next";
import { menuList } from "./menuData";

const route = useRoute();
const { menus } = menuList();

const iconMap: Record<string, Component> = {
  main: Home,
  creditCard: BankCard,
  budget: Wallet,
  period: CalendarThree,
  pieChart: ChartPie,
  setting: SettingTwo,
  about: Info,
};
</script>

<style scoped lang="scss">
.mobile-nav {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
}

.mobile-nav__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 5px 2px;
  border-radius: 9px;
  color: var(--ht-ink-muted);
  font-size: 11px;
  font-weight: 500;

  &.is-active {
    color: var(--ht-accent);
    background: var(--ht-accent-soft);
    font-weight: 600;
  }
}
</style>
