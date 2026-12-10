<template>
  <section class="m-card" aria-label="收支趋势">
    <div class="m-card__head">
      <h2>收支趋势</h2>
      <span class="tnum">{{ ledger.activePeriodLabel }}</span>
    </div>
    <div ref="chartContainer" class="trend-chart" />
  </section>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import echarts, { type ECharts, type SeriesOption } from "@/utils/echarts";
import { useLedgerStore } from "@/store/ledger";
import { MONEY_COLORS } from "@/styles/moneyColors";

const ledger = useLedgerStore();

const chartContainer = ref<HTMLDivElement | null>(null);
let chartInstance: ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;

function renderChart() {
  if (!chartInstance) return;
  const data = ledger.activeCashflowSeries;

  const series: SeriesOption[] = [
    {
      name: "收入",
      type: "line",
      smooth: 0.38,
      showSymbol: false,
      itemStyle: { color: MONEY_COLORS.income },
      lineStyle: { color: MONEY_COLORS.income, width: 2.2 },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: "rgba(108, 223, 183, 0.2)" },
          { offset: 1, color: "rgba(108, 223, 183, 0)" },
        ]),
      },
      data: data.map((point) => point.income),
    },
    {
      name: "支出",
      type: "line",
      smooth: 0.38,
      showSymbol: false,
      itemStyle: { color: MONEY_COLORS.expense },
      lineStyle: { color: MONEY_COLORS.expense, width: 2.2 },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: "rgba(232, 128, 123, 0.2)" },
          { offset: 1, color: "rgba(232, 128, 123, 0)" },
        ]),
      },
      data: data.map((point) => point.expense),
    },
  ];

  chartInstance.setOption(
    {
      animationDuration: 360,
      grid: { top: 14, right: 8, bottom: 8, left: 4, containLabel: true },
      tooltip: {
        trigger: "axis",
        confine: true,
        backgroundColor: "#ffffff",
        borderColor: "rgba(20, 21, 24, 0.08)",
        borderWidth: 1,
        padding: [8, 12],
        textStyle: { color: "#141518", fontSize: 12 },
        formatter(params: unknown) {
          const list = Array.isArray(params) ? (params as Array<{ dataIndex: number }>) : [];
          const point = data[list[0]?.dataIndex ?? -1];
          if (!point) return "";
          return [
            `<div style="font-size:11px;color:#969aa3;margin-bottom:4px;">${point.date}</div>`,
            `<div style="color:${MONEY_COLORS.income};font-variant-numeric:tabular-nums;">收入 +${ledger.formatCurrency(point.income)}</div>`,
            `<div style="color:${MONEY_COLORS.expense};font-variant-numeric:tabular-nums;">支出 -${ledger.formatCurrency(point.expense)}</div>`,
          ].join("");
        },
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: data.map((point) => point.day),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: "#969aa3", fontSize: 11, margin: 10, interval: 4 },
      },
      yAxis: {
        type: "value",
        splitNumber: 3,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: "#969aa3",
          fontSize: 11,
          formatter: (val: number) =>
            ledger.privacyMode ? "****" : Math.abs(val) >= 1000 ? `${(val / 1000).toFixed(1)}k` : `${val}`,
        },
        splitLine: { lineStyle: { color: "rgba(20, 21, 24, 0.06)", type: "dashed" } },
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

watch(
  () => [ledger.activeCashflowSeries, ledger.privacyMode, ledger.baseCurrency],
  renderChart,
  { deep: true }
);

onUnmounted(() => {
  resizeObserver?.disconnect();
  chartInstance?.dispose();
  chartInstance = null;
});
</script>

<style scoped lang="scss">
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

.m-card__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;

  h2 {
    margin: 0;
    font-size: 14.5px;
    font-weight: 650;
    color: var(--ht-ink);
  }

  span {
    font-size: 12px;
    color: var(--ht-ink-muted);
  }
}

.trend-chart {
  width: 100%;
  height: 200px;
}
</style>
