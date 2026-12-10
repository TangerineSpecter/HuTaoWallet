<template>
  <div class="m-ledger">
    <PeriodBar />

    <section class="m-card m-summary" aria-label="当月收支概览">
      <div class="m-summary__cell">
        <span class="m-summary__label">
          <i class="m-dot m-dot--expense" aria-hidden="true" />
          支出
        </span>
        <strong class="m-summary__val m-summary__val--expense tnum">
          {{ ledger.formatCurrency(ledger.activePeriodExpense) }}
        </strong>
      </div>
      <div class="m-summary__cell">
        <span class="m-summary__label">
          <i class="m-dot m-dot--income" aria-hidden="true" />
          收入
        </span>
        <strong class="m-summary__val m-summary__val--income tnum">
          {{ ledger.formatCurrency(ledger.activePeriodIncome) }}
        </strong>
      </div>
      <div class="m-summary__cell">
        <span class="m-summary__label">
          <i class="m-dot m-dot--ink" aria-hidden="true" />
          结余
        </span>
        <strong class="m-summary__val tnum" :class="balanceClass">
          {{ ledger.formatCurrency(balance) }}
        </strong>
      </div>
      <p class="m-summary__foot tnum">{{ ledger.activePeriodLabel }} · 共 {{ txCount }} 笔</p>
    </section>

    <ReminderStrip />

    <section class="m-card" aria-label="流水明细">
      <div class="m-filter" role="group" aria-label="筛选流水类型">
        <button
          v-for="tab in filterTabs"
          :key="tab.value"
          type="button"
          :class="{ 'is-active': typeFilter === tab.value }"
          @click="typeFilter = tab.value"
        >
          {{ tab.label }}
        </button>
      </div>

      <TxList :type-filter="typeFilter" @count="txCount = $event" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import PeriodBar from "@/views/mobile/components/PeriodBar.vue";
import ReminderStrip from "@/views/mobile/components/ReminderStrip.vue";
import TxList from "@/views/mobile/components/TxList.vue";
import { useLedgerStore } from "@/store/ledger";

type FilterValue = "all" | "0" | "1" | "2" | "3";

const ledger = useLedgerStore();
const typeFilter = ref<FilterValue>("all");
const txCount = ref(0);

const filterTabs: { label: string; value: FilterValue }[] = [
  { label: "全部", value: "all" },
  { label: "支出", value: "0" },
  { label: "收入", value: "1" },
  { label: "转账", value: "2" },
  { label: "还款", value: "3" },
];

const balance = computed(() =>
  Number((ledger.activePeriodIncome - ledger.activePeriodExpense).toFixed(2))
);

const balanceClass = computed(() =>
  balance.value < 0 ? "m-summary__val--expense" : "m-summary__val--balance"
);
</script>

<style scoped lang="scss">
.m-ledger {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.m-card {
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  border-radius: var(--ht-radius-xl);
  box-shadow: var(--ht-shadow-card);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.m-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.m-summary__cell {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.m-summary__label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--ht-ink-secondary);
}

.m-summary__val {
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--ht-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  &--expense {
    color: var(--ht-money-expense);
  }

  &--income {
    color: var(--ht-money-income);
  }

  &--balance {
    color: var(--ht-money-income-ink);
  }
}

.m-summary__foot {
  grid-column: 1 / -1;
  margin: 0;
  padding-top: 10px;
  border-top: 1px solid var(--ht-line);
  font-size: 12px;
  color: var(--ht-ink-muted);
}

.m-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;

  &--expense {
    background: var(--ht-money-expense);
  }

  &--income {
    background: var(--ht-money-income);
  }

  &--ink {
    background: var(--ht-ink);
  }
}

.m-filter {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: var(--ht-surface-subtle);

  button {
    height: 30px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--ht-ink-secondary);
    font-size: 12.5px;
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
