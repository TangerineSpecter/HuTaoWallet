<template>
  <div class="wealth-overview">
    <!-- 上半区：净资产主数字 + 资产负债构成比例条 -->
    <div class="wealth-hero">
      <div class="wealth-hero__main">
        <div class="wealth-eyebrow">
          <span>净资产</span>
          <span
            v-if="netWorthCompare.hasBaseline && netWorthCompare.percent !== null"
            class="trend-chip tnum"
            :class="{ 'trend-chip--down': netWorthCompare.percent < 0 }"
          >
            <TrendingUp v-if="netWorthCompare.percent >= 0" theme="outline" size="12" :stroke-width="3.6" />
            <TrendingDown v-else theme="outline" size="12" :stroke-width="3.6" />
            {{ netWorthCompare.percent >= 0 ? "+" : "" }}{{ netWorthCompare.percent }}% 较上月末
          </span>
        </div>

        <div class="wealth-figure tnum">
          <span class="wealth-figure__sym">{{ ledger.netWorth < 0 && !ledger.privacyMode ? "−" : "" }}{{ currencySymbol }}</span>
          <span class="wealth-figure__int">{{ splitAmount(ledger.netWorth).int }}</span>
          <span v-if="splitAmount(ledger.netWorth).dec" class="wealth-figure__dec">.{{ splitAmount(ledger.netWorth).dec }}</span>
        </div>
      </div>

      <div class="wealth-composition">
        <div class="composition-legend">
          <router-link to="/credit-card" class="comp-item comp-item--link" title="查看全部账户">
            <i class="comp-dot comp-dot--asset" />
            总资产
            <strong class="tnum">{{ formatMoney(ledger.totalAssets) }}</strong>
          </router-link>
          <span class="comp-item">
            <i class="comp-dot comp-dot--debt" />
            负债
            <strong class="tnum">{{ formatMoney(ledger.creditDebt) }}</strong>
          </span>
        </div>
        <div class="composition-bar" aria-hidden="true">
          <span class="composition-bar__asset" :style="{ width: assetRatio + '%' }" />
          <span class="composition-bar__debt" :style="{ width: debtRatio + '%' }" />
        </div>
      </div>
    </div>

    <!-- 下半区：建筑感水平分隔线 + 3列纯净 KPI（无廉价彩色方框） -->
    <div class="kpi-strip">
      <div class="kpi-cell">
        <div class="kpi-cell__label">
          <span class="kpi-dot kpi-dot--expense" />
          {{ periodKpiLabel }}支出
        </div>
        <div class="kpi-cell__val kpi-cell__val--expense tnum">
          {{ currencySymbol }}{{ splitAmount(ledger.activePeriodExpense).int
          }}<span v-if="splitAmount(ledger.activePeriodExpense).dec" class="dec">.{{ splitAmount(ledger.activePeriodExpense).dec }}</span>
        </div>
        <div class="kpi-cell__sub">
          <template v-if="expenseCompare.hasBaseline && expenseCompare.percent !== null">
            {{ compareLabel }}
            <span class="tnum" :class="expenseCompare.percent <= 0 ? 'delta-good' : 'delta-warn'">
              {{ expenseCompare.percent >= 0 ? "+" : "" }}{{ expenseCompare.percent }}%
            </span>
          </template>
          <template v-else>
            统计区间 <span class="tnum">{{ ledger.activePeriodLabel }}</span>
          </template>
        </div>
      </div>

      <div class="kpi-cell">
        <div class="kpi-cell__label">
          <span class="kpi-dot kpi-dot--income" />
          {{ periodKpiLabel }}收入
        </div>
        <div class="kpi-cell__val kpi-cell__val--income tnum">
          {{ currencySymbol }}{{ splitAmount(ledger.activePeriodIncome).int
          }}<span v-if="splitAmount(ledger.activePeriodIncome).dec" class="dec">.{{ splitAmount(ledger.activePeriodIncome).dec }}</span>
        </div>
        <div class="kpi-cell__sub">
          <template v-if="incomeCompare.hasBaseline && incomeCompare.percent !== null">
            {{ compareLabel }}
            <span class="tnum" :class="incomeCompare.percent >= 0 ? 'delta-good' : 'delta-warn'">
              {{ incomeCompare.percent >= 0 ? "+" : "" }}{{ incomeCompare.percent }}%
            </span>
            · 结余 <strong class="tnum">{{ formatMoney(ledger.activePeriodIncome - ledger.activePeriodExpense) }}</strong>
          </template>
          <template v-else>
            净结余 <strong class="tnum">{{ formatMoney(ledger.activePeriodIncome - ledger.activePeriodExpense) }}</strong>
          </template>
        </div>
      </div>

      <div class="kpi-cell">
        <div class="kpi-cell__label">
          <span class="kpi-dot kpi-dot--budget" />
          {{ ledger.isAnnualOverview ? "年度预算余量" : "剩余可支配预算" }}
          <span class="budget-tag tnum">{{ ledger.activeBudgetUsedPercent }}%</span>
        </div>
        <div class="kpi-cell__val tnum">
          {{ currencySymbol }}{{ splitAmount(ledger.activeRemainingBudget).int
          }}<span v-if="splitAmount(ledger.activeRemainingBudget).dec" class="dec">.{{ splitAmount(ledger.activeRemainingBudget).dec }}</span>
        </div>
        <div
          class="budget-line"
          role="progressbar"
          :aria-valuenow="ledger.activeBudgetUsedPercent"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <span
            class="budget-line__fill"
            :class="{ 'is-high': ledger.activeBudgetUsedPercent >= 85 }"
            :style="{ width: ledger.activeBudgetUsedPercent + '%' }"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { TrendingDown, TrendingUp } from "@icon-park/vue-next";
import { useLedgerStore } from "@/store/ledger";

const ledger = useLedgerStore();
const formatMoney = (value: number) => ledger.formatCurrency(value);
const currencySymbol = computed(() => ledger.exchangeRates.find((item) => item.code === ledger.baseCurrency)?.symbol || ledger.baseCurrency);
const compareLabel = computed(() => ledger.activePeriodComparison.compareLabel);
const expenseCompare = computed(() => ledger.activePeriodComparison.expense);
const incomeCompare = computed(() => ledger.activePeriodComparison.income);
const netWorthCompare = computed(() => ledger.activePeriodComparison.netWorth);
const periodKpiLabel = computed(() => {
  if (ledger.isAnnualOverview) return "本年";
  if (ledger.activePeriodPrefix === ledger.currentMonth) return "本月";
  const month = Number(ledger.activePeriodPrefix.slice(5, 7));
  return month >= 1 && month <= 12 ? `${month} 月` : "本月";
});

const assetRatio = computed(() => {
  const sum = ledger.totalAssets + ledger.creditDebt;
  return sum > 0 ? (ledger.totalAssets / sum) * 100 : 100;
});

const debtRatio = computed(() => Math.max(0, 100 - assetRatio.value));

function splitAmount(value: number) {
  if (ledger.privacyMode) return { int: "****", dec: "" };
  if (!Number.isFinite(value)) return { int: "—", dec: "–" };
  const fixed = Math.abs(value).toFixed(2);
  const [rawInt, dec] = fixed.split(".");
  const int = Number(rawInt).toLocaleString("zh-CN");
  return { int, dec };
}
</script>

<style scoped lang="scss">
.wealth-overview {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 20px;
}

.wealth-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
}

.wealth-hero__main {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.wealth-eyebrow {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ht-ink-secondary);
}

.trend-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-money-income-bg);
  color: #218f6a;
  font-size: 11.5px;
  font-weight: 600;

  &--down {
    background: var(--ht-money-expense-bg);
    color: var(--ht-money-expense);
  }
}

.delta-warn {
  color: var(--ht-money-expense);
  font-weight: 600;
}

.wealth-figure {
  display: flex;
  align-items: baseline;
  line-height: 1;
  letter-spacing: -0.03em;

  &__sym {
    font-size: 24px;
    font-weight: 600;
    color: var(--ht-ink-muted);
    margin-right: 4px;
  }

  &__int {
    font-size: clamp(34px, 3.6vw, 46px);
    font-weight: 700;
    color: var(--ht-ink);
  }

  &__dec {
    font-size: 22px;
    font-weight: 600;
    color: var(--ht-ink-muted);
  }
}

.wealth-composition {
  min-width: 210px;
  max-width: 280px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 4px;
}

.composition-legend {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--ht-ink-secondary);
}

.comp-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;

  strong {
    color: var(--ht-ink);
    font-weight: 650;
  }

  &--link:hover strong {
    color: var(--ht-accent);
  }
}

.comp-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;

  &--asset {
    background: var(--ht-money-income);
  }

  &--debt {
    background: var(--ht-money-expense);
  }
}

.composition-bar {
  height: 5px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  display: flex;
  gap: 2px;
  overflow: hidden;

  &__asset {
    background: var(--ht-money-income);
    border-radius: var(--ht-radius-pill);
  }

  &__debt {
    background: var(--ht-money-expense);
    border-radius: var(--ht-radius-pill);
  }
}

.kpi-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding-top: 18px;
  border-top: 1px solid var(--ht-line);
}

.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-right: 18px;

  & + & {
    padding-left: 20px;
    border-left: 1px solid var(--ht-line);
  }
}

.kpi-cell__label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ht-ink-secondary);
}

.kpi-dot {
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

  &--budget {
    background: var(--ht-money-transfer);
  }
}

.budget-tag {
  margin-left: auto;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ht-ink-muted);
}

.kpi-cell__val {
  font-size: clamp(20px, 1.9vw, 25px);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.15;
  color: var(--ht-ink);

  .dec {
    font-size: 14px;
    opacity: 0.72;
  }

  &--expense {
    color: var(--ht-money-expense);
  }

  &--income {
    color: var(--ht-money-income);
  }
}

.kpi-cell__sub {
  font-size: 12px;
  color: var(--ht-ink-muted);

  strong {
    color: var(--ht-ink-secondary);
    font-weight: 600;
  }
}

.delta-good {
  color: #218f6a;
  font-weight: 600;
}

.budget-line {
  margin-top: 4px;
  height: 5px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  overflow: hidden;
}

.budget-line__fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--ht-money-transfer);
  transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1);

  &.is-high {
    background: var(--ht-accent);
  }
}

@media (max-width: 700px) {
  .kpi-strip {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }

  .kpi-cell {
    padding-right: 0;

    & + & {
      padding-left: 0;
      padding-top: 16px;
      border-left: 0;
      border-top: 1px solid var(--ht-line);
    }
  }
}
</style>
