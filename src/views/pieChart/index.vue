<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import * as echarts from "echarts";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import { demoMonth, spending, weekLabels } from "@/views/walletDemoData";
import { utils } from "@/utils/utils";

const { formatMoney } = utils;
const modes = ["支出", "收入"] as const;
const mode = ref<(typeof modes)[number]>("支出");
const chartElement = ref<HTMLDivElement>();
let chart: echarts.ECharts | undefined;
let resizeObserver: ResizeObserver | undefined;

const expense = spending.支出.total;
const income = spending.收入.total;
const categories = computed(() => [...spending[mode.value].categories]
  .sort((a, b) => b.amount - a.amount)
  .map(category => ({ ...category, share: category.amount / spending[mode.value].total * 100 })));
const chartDescription = computed(() => spending[mode.value].byWeek
  .map((amount, index) => weekLabels[index] + " " + formatMoney(amount)).join("，"));

function updateChart() {
  const data = spending[mode.value].byWeek;
  const interval = mode.value === "支出" ? 1000 : 3000;
  chart?.setOption({
    animation: false,
    grid: { top: 12, left: 7, right: 8, bottom: 8, containLabel: true },
    tooltip: {
      trigger: "axis",
      confine: true,
      valueFormatter: (value: unknown) => typeof value === "number" ? formatMoney(value) : "",
      axisPointer: { type: "shadow" },
    },
    xAxis: {
      type: "category",
      data: weekLabels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: "#dfe3eb" } },
      axisLabel: { color: "#616b7b", interval: 0, fontSize: 11 },
    },
    yAxis: {
      type: "value",
      max: interval * 5,
      interval,
      axisLabel: { color: "#616b7b", fontSize: 11 },
      splitLine: { lineStyle: { color: "#ecedf3" } },
    },
    series: [{
      name: mode.value,
      type: "bar",
      barMaxWidth: 42,
      data,
      itemStyle: {
        color: mode.value === "支出" ? "#7564d0" : "#378467",
        borderRadius: [4, 4, 0, 0],
      },
    }],
  }, true);
}

onMounted(() => {
  if (!chartElement.value) return;
  chart = echarts.init(chartElement.value);
  updateChart();
  resizeObserver = new ResizeObserver(() => chart?.resize());
  resizeObserver.observe(chartElement.value);
});

watch(mode, updateChart);
onUnmounted(() => {
  resizeObserver?.disconnect();
  chart?.dispose();
});
</script>

<template>
  <WalletPage title="统计" description="按周查看收支变化，了解各分类的占比。" icon="PieChart" :scope="demoMonth">
    <WalletPanel title="收支概览" tone="sky">
      <dl class="wallet-metrics">
        <div class="wallet-metric wallet-metric--purple">
          <dt>本月结余</dt>
          <dd>{{ formatMoney(income - expense) }}</dd>
        </div>
        <div class="wallet-metric wallet-metric--mint">
          <dt>总收入</dt>
          <dd>{{ formatMoney(income) }}</dd>
        </div>
        <div class="wallet-metric wallet-metric--peach">
          <dt>总支出</dt>
          <dd>{{ formatMoney(expense) }}</dd>
        </div>
      </dl>
    </WalletPanel>

    <div class="wallet-grid">
      <WalletPanel :title="mode + '趋势'" tone="orange">
        <template #actions>
          <div class="wallet-filters" role="group" aria-label="选择统计类型">
            <button v-for="option in modes" :key="option" type="button"
              :aria-pressed="mode === option" @click="mode = option">{{ option }}</button>
          </div>
        </template>
        <div ref="chartElement" class="statistics-chart" role="img" :aria-label="mode + '趋势，' + chartDescription" />
      </WalletPanel>

      <WalletPanel :title="mode + '分布'" tone="sky">
        <ul class="wallet-list">
          <li v-for="category in categories" :key="category.name" class="statistics-category">
            <div class="wallet-pair">
              <h3>{{ category.name }}</h3>
              <div class="statistics-values">
                <strong>{{ formatMoney(category.amount) }}</strong>
                <span class="wallet-muted">{{ category.share.toFixed(1) }}%</span>
              </div>
            </div>
            <div class="wallet-track" aria-hidden="true">
              <span :class="{ 'statistics-income': mode === '收入' }" :style="{ width: category.share + '%' }" />
            </div>
          </li>
        </ul>
      </WalletPanel>
    </div>
  </WalletPage>
</template>

<style scoped lang="scss">
.statistics-chart {
  width: 100%;
  height: 260px;
}

.statistics-category {
  display: grid;
  gap: 6px;
  padding: 9px 0;

  &:first-child { padding-top: 2px; }
  &:last-child { padding-bottom: 2px; }

  .wallet-track { height: 5px; }
}

.statistics-values {
  display: flex;
  align-items: baseline;
  gap: 6px;
  text-align: right;

  span { min-width: 48px; }
}

.wallet-track .statistics-income {
  background: #378467;
}

@media (max-width: 560px) {
  .statistics-chart { height: 196px; }
}
</style>
