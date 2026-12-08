<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import echarts, { type ECharts } from "@/utils/echarts";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import { MONEY_COLORS } from "@/styles/moneyColors";
import { useLedgerStore } from "@/store/ledger";
import { calcChangeComparison } from "@/utils/financeAnalytics";

const props = defineProps<{
  statYear?: number;
}>();

const ledger = useLedgerStore();
type RangeKey = "6m" | "12m" | "year";
const range = ref<RangeKey>("6m");

const chartEl = ref<HTMLDivElement | null>(null);
let chart: ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;

const points = computed(() => {
  if (range.value === "12m") return ledger.getNetWorthHistory(12);
  if (range.value === "year") {
    return ledger.getNetWorthHistory({ year: props.statYear || Number(ledger.currentMonth.slice(0, 4)) });
  }
  return ledger.getNetWorthHistory(6);
});

const summary = computed(() => {
  const list = points.value;
  if (!list.length) return { latest: 0, start: 0, delta: 0, percent: null as number | null };
  const start = list[0].netWorth;
  const latest = list[list.length - 1].netWorth;
  const cmp = calcChangeComparison(latest, start);
  return { latest, start, delta: cmp.delta, percent: cmp.percent };
});

function renderChart() {
  if (!chart) return;
  const list = points.value;
  chart.setOption({
    animationDuration: 360,
    tooltip: {
      trigger: "axis",
      backgroundColor: "#ffffff",
      borderColor: "rgba(20, 21, 24, 0.1)",
      borderWidth: 1,
      textStyle: { color: "#141518", fontSize: 12 },
      formatter(params: unknown) {
        const items = Array.isArray(params) ? (params as Array<{ dataIndex: number }>) : [];
        const point = list[items[0]?.dataIndex ?? -1];
        if (!point) return "";
        return `<div style="font-weight:600;margin-bottom:4px">${point.period}（截至 ${point.endDate}）</div>
          <div>净资产：<strong style="color:#141518">${ledger.formatCurrency(point.netWorth)}</strong></div>
          <div>总资产：<strong style="color:${MONEY_COLORS.incomeInk}">${ledger.formatCurrency(point.totalAssets)}</strong></div>
          <div>总负债：<strong style="color:${MONEY_COLORS.expense}">${ledger.formatCurrency(point.totalDebts)}</strong></div>`;
      },
    },
    legend: {
      top: 0,
      right: 6,
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { color: "#5e626b", fontSize: 12 },
    },
    grid: { left: 10, right: 14, top: 34, bottom: 10, containLabel: true },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: list.map((p) => p.label),
      axisLine: { lineStyle: { color: "rgba(20, 21, 24, 0.12)" } },
      axisTick: { show: false },
      axisLabel: { color: "#5e626b", fontSize: 11.5 },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "rgba(20, 21, 24, 0.06)", type: "dashed" } },
      axisLabel: {
        color: "#969aa3",
        fontSize: 11,
        formatter: (v: number) => (ledger.privacyMode ? "****" : Math.abs(v) >= 10000 ? `${(v / 10000).toFixed(1)}万` : String(v)),
      },
    },
    series: [
      {
        name: "净资产",
        type: "line",
        smooth: 0.3,
        symbolSize: 6,
        lineStyle: { width: 2.5, color: MONEY_COLORS.transfer },
        itemStyle: { color: MONEY_COLORS.transfer },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: "rgba(109, 89, 254, 0.18)" },
            { offset: 1, color: "rgba(109, 89, 254, 0.01)" },
          ]),
        },
        data: list.map((p) => p.netWorth),
      },
      {
        name: "总资产",
        type: "line",
        smooth: 0.3,
        symbolSize: 5,
        lineStyle: { width: 2, color: MONEY_COLORS.income },
        itemStyle: { color: MONEY_COLORS.income },
        data: list.map((p) => p.totalAssets),
      },
      {
        name: "总负债",
        type: "line",
        smooth: 0.3,
        symbolSize: 5,
        lineStyle: { width: 1.8, type: "dashed", color: MONEY_COLORS.expense },
        itemStyle: { color: MONEY_COLORS.expense },
        data: list.map((p) => p.totalDebts),
      },
    ],
  });
}

onMounted(() => {
  if (chartEl.value) {
    chart = echarts.init(chartEl.value);
    renderChart();
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => chart?.resize());
      resizeObserver.observe(chartEl.value);
    }
  }
});

onUnmounted(() => {
  resizeObserver?.disconnect();
  chart?.dispose();
  chart = null;
});

watch([points, () => ledger.baseCurrency, () => ledger.privacyMode], renderChart);
</script>

<template>
  <WalletPanel title="净资产与资产负债走势" subtitle="按月末节点结合当前账户余额与历史流水精确反推">
    <template #actions>
      <div class="ht-seg" role="group" aria-label="选择净资产走势区间">
        <button type="button" :class="{ 'is-active': range === '6m' }" @click="range = '6m'">近 6 月</button>
        <button type="button" :class="{ 'is-active': range === '12m' }" @click="range = '12m'">近 12 月</button>
        <button type="button" :class="{ 'is-active': range === 'year' }" @click="range = 'year'">
          {{ props.statYear || ledger.currentMonth.slice(0, 4) }} 年
        </button>
      </div>
    </template>

    <div class="nw-meta-strip tnum">
      <span>当前净资产 <strong>{{ ledger.formatCurrency(summary.latest) }}</strong></span>
      <span>期初净资产 <strong>{{ ledger.formatCurrency(summary.start) }}</strong></span>
      <span>
        区间变动
        <strong :class="summary.delta >= 0 ? 'nw-up' : 'nw-down'">
          {{ summary.delta >= 0 ? "+" : "" }}{{ ledger.formatCurrency(summary.delta) }}
          <template v-if="summary.percent !== null">
            （{{ summary.percent >= 0 ? "+" : "" }}{{ summary.percent }}%）
          </template>
        </strong>
      </span>
    </div>

    <div ref="chartEl" class="nw-chart" />
  </WalletPanel>
</template>

<style scoped lang="scss">
.nw-meta-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 10px;
  font-size: 13px;
  color: var(--ht-ink-secondary);

  strong {
    margin-left: 5px;
    color: var(--ht-ink);
  }
}

.nw-up {
  color: var(--ht-money-income-ink) !important;
}

.nw-down {
  color: var(--ht-money-expense) !important;
}

.nw-chart {
  width: 100%;
  height: 250px;
}
</style>
