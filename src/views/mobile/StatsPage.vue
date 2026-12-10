<template>
  <div class="m-stats">
    <PeriodBar />

    <div class="m-seg" role="group" aria-label="切换收支类型">
      <button type="button" :class="{ 'is-active': statType === 0 }" @click="statType = 0">支出</button>
      <button type="button" :class="{ 'is-active': statType === 1 }" @click="statType = 1">收入</button>
    </div>

    <CategoryDonut :type="statType" />

    <CashflowTrend />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import PeriodBar from "@/views/mobile/components/PeriodBar.vue";
import CategoryDonut from "@/views/mobile/components/CategoryDonut.vue";
import CashflowTrend from "@/views/mobile/components/CashflowTrend.vue";

const statType = ref<0 | 1>(0);
</script>

<style scoped lang="scss">
.m-stats {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.m-seg {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: var(--ht-surface-subtle);

  button {
    height: 32px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--ht-ink-secondary);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;

    &.is-active {
      background: var(--ht-surface);
      color: var(--ht-ink);
      font-weight: 650;
      box-shadow: var(--ht-shadow-xs);
    }
  }
}
</style>
