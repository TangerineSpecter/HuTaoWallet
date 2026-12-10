<template>
  <div class="m-tabbar">
    <router-link
      v-for="item in leftTabs"
      :key="item.key"
      :to="item.path"
      class="m-tabbar__item"
      :class="{ 'is-active': activeTab === item.key }"
    >
      <component :is="item.icon" theme="outline" size="20" :stroke-width="3.2" aria-hidden="true" />
      <span>{{ item.name }}</span>
    </router-link>

    <button
      type="button"
      class="m-tabbar__fab"
      aria-label="记一笔"
      @click="ledger.openRecordModal()"
    >
      <Plus theme="outline" size="22" :stroke-width="3.8" aria-hidden="true" />
    </button>

    <router-link
      v-for="item in rightTabs"
      :key="item.key"
      :to="item.path"
      class="m-tabbar__item"
      :class="{ 'is-active': activeTab === item.key }"
    >
      <component :is="item.icon" theme="outline" size="20" :stroke-width="3.2" aria-hidden="true" />
      <span>{{ item.name }}</span>
    </router-link>
  </div>
</template>

<script setup lang="ts">
import { computed, type Component } from "vue";
import { useRoute } from "vue-router";
import { BookOpen, ChartPie, More, Plus, Wallet } from "@icon-park/vue-next";
import { useLedgerStore } from "@/store/ledger";

interface TabItem {
  key: string;
  name: string;
  path: string;
  icon: Component;
}

const tabs: TabItem[] = [
  { key: "ledger", name: "账本", path: "/m/ledger", icon: BookOpen },
  { key: "assets", name: "资产", path: "/m/assets", icon: Wallet },
  { key: "stats", name: "统计", path: "/m/stats", icon: ChartPie },
  { key: "more", name: "更多", path: "/m/more", icon: More },
];

const route = useRoute();
const ledger = useLedgerStore();

const leftTabs = tabs.slice(0, 2);
const rightTabs = tabs.slice(2);
const activeTab = computed(() => (route.meta.mobileTab as string | undefined) ?? "");
</script>

<style scoped lang="scss">
.m-tabbar {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  align-items: end;
  padding: 6px 6px calc(6px + env(safe-area-inset-bottom));
}

.m-tabbar__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 46px;
  border-radius: 10px;
  color: var(--ht-ink-muted);
  font-size: 11px;
  font-weight: 500;

  &.is-active {
    color: var(--ht-accent);
    font-weight: 650;
  }
}

.m-tabbar__fab {
  justify-self: center;
  width: 46px;
  height: 46px;
  margin-top: -18px;
  border: 3px solid var(--ht-surface);
  border-radius: 50%;
  background: var(--ht-accent);
  color: #ffffff;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(225, 76, 46, 0.32);

  &:active {
    transform: scale(0.96);
  }
}
</style>
