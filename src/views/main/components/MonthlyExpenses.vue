<template>
  <section class="panel" aria-label="收支趋势">
    <div class="panel__head">
      <div>
        <div class="head-title-row">
          <h2>收支趋势</h2>
          <span class="period-chip tnum">{{ ledger.activePeriodLabel }}</span>
          <div class="legend-pills" role="group" aria-label="切换趋势系列">
            <button
              type="button"
              class="legend-pill"
              :class="{ 'is-off': !visibleSeries.expense }"
              :aria-pressed="visibleSeries.expense"
              @click="toggleSeries('expense')"
            >
              <i class="legend-dot legend-dot--expense" />
              <span>支出</span>
            </button>
            <button
              type="button"
              class="legend-pill"
              :class="{ 'is-off': !visibleSeries.income }"
              :aria-pressed="visibleSeries.income"
              @click="toggleSeries('income')"
            >
              <i class="legend-dot legend-dot--income" />
              <span>收入</span>
            </button>
            <button
              type="button"
              class="legend-pill"
              :class="{ 'is-off': !visibleSeries.balance }"
              :aria-pressed="visibleSeries.balance"
              @click="toggleSeries('balance')"
            >
              <i class="legend-dot legend-dot--balance" aria-hidden="true" />
              <span>结余</span>
            </button>
          </div>
        </div>

        <div class="trend-summary tnum">
          <span v-if="visibleSeries.balance">
            区间结余 <strong :style="{ color: `var(${balanceColorToken(totalBalanceCents)})` }">{{ formatBalance(totalBalanceCents) }}</strong>
          </span>
          <template v-else>
            <span>{{ ledger.isAnnualOverview ? "月均支出" : "日均支出" }} <strong class="exp-val">{{ ledger.formatCurrency(avgExpense) }}</strong></span>
            <span class="dot-sep" aria-hidden="true" />
            <span>{{ ledger.isAnnualOverview ? "全年收入" : "区间收入" }} <strong class="inc-val">{{ ledger.formatCurrency(totalIncome) }}</strong></span>
            <span class="dot-sep" aria-hidden="true" />
            <span>支出峰值 <strong class="exp-val">{{ ledger.formatCurrency(peakExpense.expense) }}</strong>（{{ peakExpense.day }}）</span>
          </template>
        </div>
      </div>

      <span v-if="ledger.isAnnualOverview" class="annual-range-tag tnum">1–12 月全年</span>
      <div v-else class="seg-control" role="group" aria-label="时间跨度">
        <button
          type="button"
          :class="{ 'is-active': range === '14d' }"
          @click="range = '14d'"
        >
          {{ ledger.activePeriodPrefix === ledger.currentMonth ? "近 14 天" : "后 14 天" }}
        </button>
        <button
          type="button"
          :class="{ 'is-active': range === 'month' }"
          @click="range = 'month'"
        >
          {{ ledger.activePeriodPrefix === ledger.currentMonth ? "本月全览" : "全月概览" }}
        </button>
      </div>
    </div>

    <div ref="chartContainer" class="trend-chart" />
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import echarts, { type ECharts, type SeriesOption } from "@/utils/echarts";
import { walletToday } from "@/utils/walletDate";
import { useLedgerStore } from "@/store/ledger";
import { MONEY_COLORS } from "@/styles/moneyColors";

const ledger = useLedgerStore();

const range = ref<"14d" | "month">("14d");
const showBalance = ref(false);
const cashflowSeries = reactive({ expense: true, income: true });
const visibleSeries = computed(() => ({
  expense: !showBalance.value && cashflowSeries.expense,
  income: !showBalance.value && cashflowSeries.income,
  balance: showBalance.value,
}));

const chartContainer = ref<HTMLDivElement | null>(null);
let chartInstance: ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;

const activeSeries = computed(() => {
  const all = ledger.activeCashflowSeries;
  const elapsed = ledger.activePeriodPrefix === ledger.currentMonth
    ? all.filter((point) => point.date <= walletToday())
    : all;
  const list = ledger.isAnnualOverview || range.value === "month" ? all : elapsed.slice(-14);
  return list.map((point) => ({
    ...point,
    balanceCents: Math.round(point.income * 100) - Math.round(point.expense * 100),
  }));
});

watch(
  () => ledger.activePeriodPrefix,
  (prefix) => {
    range.value = prefix === ledger.currentMonth ? "14d" : "month";
  }
);

const avgExpense = computed(() => {
  const list = activeSeries.value;
  if (!list.length) return 0;
  return list.reduce((sum, item) => sum + item.expense, 0) / list.length;
});

const totalIncome = computed(() =>
  activeSeries.value.reduce((sum, item) => sum + item.income, 0)
);
const totalBalanceCents = computed(() =>
  activeSeries.value.reduce((sum, item) => sum + item.balanceCents, 0)
);

const peakExpense = computed(() => {
  const list = activeSeries.value;
  if (!list.length) return { day: "-", expense: 0 };
  return list.reduce((best, cur) => (cur.expense > best.expense ? cur : best), list[0]);
});

function toggleSeries(kind: keyof typeof cashflowSeries | "balance") {
  if (kind === "balance") {
    showBalance.value = !showBalance.value;
  } else if (showBalance.value) {
    cashflowSeries[kind] = true;
    showBalance.value = false;
  } else if (!cashflowSeries[kind] || (cashflowSeries.expense && cashflowSeries.income)) {
    cashflowSeries[kind] = !cashflowSeries[kind];
  }
}

function balanceColorToken(cents: number) {
  if (cents === 0) return "--ht-ink-secondary";
  return cents > 0 ? "--ht-money-income" : "--ht-money-expense";
}

function formatBalance(cents: number) {
  return (cents > 0 ? "+" : "") + ledger.formatCurrency(cents / 100);
}

function renderChart() {
  if (!chartInstance) return;
  const data = activeSeries.value;
  const visible = visibleSeries.value;

  const series: SeriesOption[] = [];

  if (visible.balance) {
    const chartStyle = getComputedStyle(chartInstance.getDom());
    series.push({
      name: "结余",
      type: "bar",
      barMaxWidth: 15,
      z: 1,
      data: data.map(({ balanceCents }) => ({
        value: balanceCents / 100,
        itemStyle: {
          color: chartStyle.getPropertyValue(balanceColorToken(balanceCents)).trim(),
          borderRadius: balanceCents < 0 ? [0, 0, 3, 3] : [3, 3, 0, 0],
        },
      })),
      markLine: {
        silent: true,
        symbol: "none",
        label: { show: false },
        lineStyle: { color: "rgba(20, 21, 24, 0.18)", type: "solid" },
        data: [{ yAxis: 0 }],
      },
    });
  }

  if (visible.income) {
    series.push({
      name: "收入",
      type: "line",
      smooth: 0.38,
      showSymbol: false,
      symbol: "circle",
      symbolSize: 8,
      itemStyle: {
        color: MONEY_COLORS.income,
        borderColor: "#ffffff",
        borderWidth: 2,
      },
      lineStyle: {
        color: MONEY_COLORS.income,
        width: 2.5,
      },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: "rgba(108, 223, 183, 0.22)" },
          { offset: 1, color: "rgba(108, 223, 183, 0.0)" },
        ]),
      },
      data: data.map((d) => d.income),
    });
  }

  if (visible.expense) {
    series.push({
      name: "支出",
      type: "line",
      smooth: 0.38,
      showSymbol: false,
      symbol: "circle",
      symbolSize: 8,
      itemStyle: {
        color: MONEY_COLORS.expense,
        borderColor: "#ffffff",
        borderWidth: 2,
      },
      lineStyle: {
        color: MONEY_COLORS.expense,
        width: 2.5,
      },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: "rgba(232, 128, 123, 0.22)" },
          { offset: 1, color: "rgba(232, 128, 123, 0.0)" },
        ]),
      },
      markPoint: {
        symbol: "circle",
        symbolSize: 7,
        label: { show: false },
        itemStyle: {
          color: MONEY_COLORS.accent,
          borderColor: "#ffffff",
          borderWidth: 2,
        },
        data: [{ type: "max", name: "支出峰值" }],
      },
      data: data.map((d) => d.expense),
    });
  }

  chartInstance.setOption(
    {
      animationDuration: 420,
      grid: {
        top: 22,
        right: 12,
        bottom: 22,
        left: 4,
        containLabel: true,
      },
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#ffffff",
        borderColor: "rgba(20, 21, 24, 0.08)",
        borderWidth: 1,
        padding: [10, 14],
        extraCssText: "box-shadow: 0 12px 28px rgba(20, 21, 24, 0.08); border-radius: 10px;",
        textStyle: {
          color: "#141518",
          fontSize: 12.5,
        },
        axisPointer: {
          type: "line",
          lineStyle: {
            color: "rgba(20, 21, 24, 0.16)",
            width: 1.5,
            type: "dashed",
          },
        },
        formatter(params: unknown) {
          const list = params as Array<{ dataIndex: number }>;
          const idx = list[0]?.dataIndex ?? 0;
          const point = data[idx];
          if (!point) return "";
          const rows: string[] = [
            `<div style="font-size:11px;color:#969aa3;margin-bottom:6px;">${point.date}</div>`,
          ];
          if (visible.income) {
            rows.push(
              `<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:3px;">
                <span style="display:inline-flex;align-items:center;gap:6px;color:#5e626b;font-size:12px;">
                  <i style="width:7px;height:7px;border-radius:50%;background:${MONEY_COLORS.income};display:inline-block;"></i>收入
                </span>
                <strong style="color:${MONEY_COLORS.income};font-variant-numeric:tabular-nums;">+${ledger.formatCurrency(point.income)}</strong>
              </div>`
            );
          }
          if (visible.expense) {
            rows.push(
              `<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:3px;">
                <span style="display:inline-flex;align-items:center;gap:6px;color:#5e626b;font-size:12px;">
                  <i style="width:7px;height:7px;border-radius:50%;background:${MONEY_COLORS.expense};display:inline-block;"></i>支出
                </span>
                <strong style="color:${MONEY_COLORS.expense};font-variant-numeric:tabular-nums;">-${ledger.formatCurrency(point.expense)}</strong>
              </div>`
            );
          }
          if (visible.balance) {
            const color = `var(${balanceColorToken(point.balanceCents)})`;
            rows.push(
              `<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;">
                <span style="display:inline-flex;align-items:center;gap:6px;color:#5e626b;font-size:12px;">
                  <i style="width:7px;height:7px;border-radius:2px;background:${color};display:inline-block;"></i>结余
                </span>
                <strong style="color:${color};font-variant-numeric:tabular-nums;">${formatBalance(point.balanceCents)}</strong>
              </div>`
            );
          }
          return rows.join("");
        },
      },
      xAxis: {
        type: "category",
        boundaryGap: visible.balance,
        data: data.map((d) => d.day),
        axisLine: { show: false, onZero: false },
        axisTick: { show: false },
        axisLabel: {
          color: "#969aa3",
          fontSize: 11.5,
          margin: 12,
        },
      },
      yAxis: {
        type: "value",
        splitNumber: 3,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: "#969aa3",
          fontSize: 11.5,
          formatter: (val: number) =>
            ledger.privacyMode ? "****" : Math.abs(val) >= 1000 ? `${(val / 1000).toFixed(1)}k` : `${val}`,
        },
        splitLine: {
          lineStyle: {
            color: "rgba(20, 21, 24, 0.06)",
            type: "dashed",
          },
        },
      },
      series,
    },
    true
  );
}

onMounted(() => {
  if (!chartContainer.value) return;
  chartInstance = echarts.init(chartContainer.value);
  renderChart();
  resizeObserver = new ResizeObserver(() => chartInstance?.resize());
  resizeObserver.observe(chartContainer.value);
});

watch([activeSeries, visibleSeries, () => ledger.baseCurrency, () => ledger.privacyMode], renderChart);

onUnmounted(() => {
  resizeObserver?.disconnect();
  chartInstance?.dispose();
});
</script>

<style scoped lang="scss">
.panel {
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  border-radius: var(--ht-radius-xl);
  padding: 22px 24px 16px;
  box-shadow: var(--ht-shadow-card);
}

.panel__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.head-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;

  h2 {
    margin: 0;
    font-size: 15.5px;
    font-weight: 650;
    color: var(--ht-ink);
  }
}

.period-chip,
.annual-range-tag {
  height: 22px;
  padding: 0 8px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 11px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
}

.legend-pills {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.legend-pill {
  height: 24px;
  padding: 0 9px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 11.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: opacity 0.15s ease, border-color 0.15s ease;

  &:hover {
    border-color: var(--ht-line-strong);
  }

  &.is-off {
    opacity: 0.42;
  }
}

.legend-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;

  &--expense {
    background: var(--ht-money-expense);
  }

  &--income {
    background: var(--ht-money-income);
  }

  &--balance {
    background: #f7e3a2;
    border-radius: 2px;
  }
}

.trend-summary {
  margin-top: 5px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  color: var(--ht-ink-muted);

  .exp-val {
    color: var(--ht-money-expense);
    font-weight: 650;
  }

  .inc-val {
    color: var(--ht-money-income);
    font-weight: 650;
  }
}

.dot-sep {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--ht-ink-muted);
}

.seg-control {
  display: inline-flex;
  padding: 3px;
  border-radius: 9px;
  background: var(--ht-surface-subtle);
  gap: 2px;

  button {
    height: 27px;
    padding: 0 11px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--ht-ink-secondary);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;

    &:hover {
      color: var(--ht-ink);
    }

    &.is-active {
      background: var(--ht-surface);
      color: var(--ht-ink);
      font-weight: 600;
      box-shadow: var(--ht-shadow-xs);
    }
  }
}

.trend-chart {
  width: 100%;
  height: 215px;
}
</style>
