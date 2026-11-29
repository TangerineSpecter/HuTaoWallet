<template>
  <section class="panel" aria-label="支出结构分布">
    <div class="panel__head">
      <div class="head-title">
        <h2>支出结构</h2>
        <span class="head-badge tnum">{{ ledger.activePeriodLabel }} · {{ categories.length }} 类</span>
      </div>
      <router-link to="/pie-chart" class="head-link">
        <span>明细</span>
        <Right theme="outline" size="13" :stroke-width="3.2" />
      </router-link>
    </div>

    <!-- 顶部结构比例条 -->
    <div class="stacked-bar" aria-hidden="true">
      <span
        v-for="(item, idx) in topCategories"
        :key="item.name"
        :style="{ width: item.share + '%', background: palette[idx % palette.length] }"
        :class="{ 'is-dim': hoveredIndex !== null && hoveredIndex !== idx }"
      />
    </div>

    <div class="donut-layout">
      <div class="donut-wrap">
        <div ref="chartContainer" class="donut-chart" />
        <div class="donut-center">
          <span class="donut-center__label">{{ activeCategory ? activeCategory.name : "总支出" }}</span>
          <strong class="donut-center__value tnum">
            {{ formatMoney(activeCategory ? activeCategory.value : totalExpense) }}
          </strong>
          <span v-if="activeCategory" class="donut-center__share tnum">{{ activeCategory.share }}%</span>
        </div>
      </div>

      <ul v-if="topCategories.length" class="category-list">
        <li
          v-for="(item, idx) in topCategories"
          :key="item.name"
          class="category-row"
          :class="{ 'is-active': hoveredIndex === idx }"
          @mouseenter="highlightIndex(idx)"
          @mouseleave="clearHighlight()"
        >
          <span class="category-row__dot" :style="{ background: palette[idx % palette.length] }" />
          <span class="category-row__name">{{ item.name }}</span>
          <span class="category-row__share tnum">{{ item.share }}%</span>
          <strong class="category-row__val tnum">{{ formatMoney(item.value) }}</strong>
        </li>
      </ul>
      <div v-else class="donut-empty">
        <p>{{ ledger.activePeriodLabel }}暂无支出记录</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import * as echarts from "echarts";
import { Right } from "@icon-park/vue-next";
import { useLedgerStore } from "@/store/ledger";
import { MONEY_CHART_PALETTE_EXPENSE } from "@/styles/moneyColors";
import { utils } from "@/utils/utils";

const ledger = useLedgerStore();
const { formatMoney } = utils;

const palette = [...MONEY_CHART_PALETTE_EXPENSE];

const chartContainer = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;
const hoveredIndex = ref<number | null>(null);

const totalExpense = computed(() =>
  ledger.activeCategoryBreakdown.reduce((sum, item) => sum + item.value, 0)
);

const categories = computed(() => {
  const total = totalExpense.value || 1;
  return ledger.activeCategoryBreakdown.map((item) => ({
    ...item,
    share: Number(((item.value / total) * 100).toFixed(1)),
  }));
});

const topCategories = computed(() => categories.value.slice(0, 5));

const activeCategory = computed(() => {
  if (hoveredIndex.value === null) return null;
  return categories.value[hoveredIndex.value] || null;
});

function highlightIndex(idx: number) {
  hoveredIndex.value = idx;
  chartInstance?.dispatchAction({ type: "highlight", seriesIndex: 0, dataIndex: idx });
}

function clearHighlight() {
  if (hoveredIndex.value !== null) {
    chartInstance?.dispatchAction({
      type: "downplay",
      seriesIndex: 0,
      dataIndex: hoveredIndex.value,
    });
  }
  hoveredIndex.value = null;
}

function renderChart() {
  if (!chartInstance) return;
  const hasData = categories.value.length > 0;
  chartInstance.setOption(
    {
      color: hasData ? palette : ["#ECEEF2"],
      tooltip: { show: false },
      series: [
        {
          name: "支出结构",
          type: "pie",
          radius: ["70%", "89%"],
          center: ["50%", "50%"],
          padAngle: hasData ? 2 : 0,
          avoidLabelOverlap: false,
          silent: !hasData,
          label: { show: false },
          labelLine: { show: false },
          itemStyle: {
            borderRadius: hasData ? 5 : 0,
            borderColor: "#ffffff",
            borderWidth: hasData ? 2 : 0,
          },
          emphasis: {
            scale: hasData,
            scaleSize: 4,
          },
          data: hasData
            ? categories.value.map((item) => ({
                name: item.name,
                value: item.value,
              }))
            : [{ name: "暂无支出", value: 1 }],
        },
      ],
    },
    true
  );
}

onMounted(() => {
  if (!chartContainer.value) return;
  chartInstance = echarts.init(chartContainer.value);
  renderChart();

  chartInstance.on("mouseover", (params) => {
    if (typeof params.dataIndex === "number") {
      hoveredIndex.value = params.dataIndex;
    }
  });
  chartInstance.on("mouseout", () => {
    hoveredIndex.value = null;
  });

  resizeObserver = new ResizeObserver(() => chartInstance?.resize());
  resizeObserver.observe(chartContainer.value);
});

watch(categories, renderChart, { deep: true });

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
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: var(--ht-shadow-card);
}

.panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.head-title {
  display: flex;
  align-items: center;
  gap: 8px;

  h2 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    color: var(--ht-ink);
  }
}

.head-badge {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.head-link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ht-ink-secondary);

  &:hover {
    color: var(--ht-accent);
  }
}

.stacked-bar {
  display: flex;
  gap: 2px;
  height: 6px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--ht-surface-subtle);

  span {
    display: block;
    height: 100%;
    transition: opacity 0.16s ease;

    &.is-dim {
      opacity: 0.35;
    }
  }
}

.donut-layout {
  display: grid;
  grid-template-columns: 146px minmax(0, 1fr);
  align-items: center;
  gap: 14px;
  flex: 1;
}

.donut-wrap {
  position: relative;
  width: 146px;
  height: 146px;
  margin: 0 auto;
}

.donut-chart {
  width: 100%;
  height: 100%;
}

.donut-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  text-align: center;
  padding: 16px;
}

.donut-center__label {
  font-size: 11px;
  color: var(--ht-ink-muted);
}

.donut-center__value {
  font-size: 14px;
  font-weight: 700;
  color: var(--ht-money-expense);
  margin-top: 2px;
  line-height: 1.2;
}

.donut-center__share {
  font-size: 11px;
  font-weight: 600;
  color: var(--ht-ink-secondary);
  margin-top: 2px;
}

.category-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.category-row {
  display: grid;
  grid-template-columns: 7px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  font-size: 12.5px;
  cursor: default;
  transition: background 0.14s ease;

  &.is-active {
    background: var(--ht-surface-subtle);
  }
}

.category-row__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.category-row__name {
  color: var(--ht-ink);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.category-row__share {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.category-row__val {
  font-weight: 700;
  color: var(--ht-money-expense);
  min-width: 68px;
  text-align: right;
}

.donut-empty {
  display: grid;
  place-items: center;
  min-height: 110px;
  font-size: 12.5px;
  color: var(--ht-ink-muted);

  p {
    margin: 0;
  }
}

@media (max-width: 560px) {
  .donut-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
