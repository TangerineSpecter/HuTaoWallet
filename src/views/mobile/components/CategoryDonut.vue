<template>
  <section class="m-card" aria-label="分类占比">
    <div class="m-card__head">
      <h2>{{ type === 0 ? "支出结构" : "收入结构" }}</h2>
      <span class="tnum">{{ ledger.activePeriodLabel }} · {{ categories.length }} 类</span>
    </div>

    <template v-if="categories.length">
      <div class="donut-wrap">
        <div ref="chartContainer" class="donut-chart" />
        <div class="donut-center">
          <span class="donut-center__label">{{ activeCategory ? activeCategory.name : type === 0 ? "总支出" : "总收入" }}</span>
          <strong class="donut-center__value tnum">
            {{ ledger.formatCurrency(activeCategory ? activeCategory.value : total) }}
          </strong>
          <span v-if="activeCategory" class="donut-center__share tnum">{{ activeCategory.share }}%</span>
        </div>
      </div>

      <ul class="cat-list">
        <li v-for="(item, idx) in categories" :key="item.name">
          <button
            type="button"
            class="cat-row"
            :class="{ 'is-active': activeIndex === idx }"
            @click="toggleRow(idx)"
          >
            <span class="cat-row__top">
              <i class="cat-row__dot" :style="{ background: colorAt(idx) }" aria-hidden="true" />
              <span class="cat-row__name">{{ item.name }}</span>
              <span class="cat-row__share tnum">{{ item.share }}%</span>
              <strong class="cat-row__val tnum">{{ ledger.formatCurrency(item.value) }}</strong>
            </span>
            <span class="cat-row__bar" aria-hidden="true">
              <i :style="{ width: item.share + '%', background: colorAt(idx) }" />
            </span>
          </button>

          <ul v-if="expandedName === item.name && item.subCategories.length" class="sub-list">
            <li v-for="sub in item.subCategories" :key="sub.name">
              <span>{{ sub.name }}</span>
              <span class="tnum">{{ ledger.formatCurrency(sub.value) }}</span>
            </li>
          </ul>
        </li>
      </ul>
    </template>

    <p v-else class="cat-empty">{{ ledger.activePeriodLabel }}暂无{{ type === 0 ? "支出" : "收入" }}记录</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import echarts, { type ECharts } from "@/utils/echarts";
import { useLedgerStore } from "@/store/ledger";
import { MONEY_CHART_PALETTE_EXPENSE, MONEY_CHART_PALETTE_INCOME } from "@/styles/moneyColors";

const props = defineProps<{ type: 0 | 1 }>();

const ledger = useLedgerStore();

const chartContainer = ref<HTMLDivElement | null>(null);
let chartInstance: ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;

const activeIndex = ref<number | null>(null);
const expandedName = ref<string | null>(null);

const palette = computed(() =>
  props.type === 0 ? [...MONEY_CHART_PALETTE_EXPENSE] : [...MONEY_CHART_PALETTE_INCOME]
);

const categories = computed(() => {
  const rows = ledger.getCategoryHierarchy(props.type, [ledger.currentBook], ledger.activePeriodPrefix);
  const sum = rows.reduce((acc, item) => acc + item.value, 0) || 1;
  return rows.map((item) => ({
    ...item,
    share: Number(((item.value / sum) * 100).toFixed(1)),
  }));
});

const total = computed(() => categories.value.reduce((acc, item) => acc + item.value, 0));

const activeCategory = computed(() =>
  activeIndex.value === null ? null : categories.value[activeIndex.value] || null
);

function colorAt(index: number) {
  return palette.value[index % palette.value.length];
}

function toggleRow(index: number) {
  const item = categories.value[index];
  if (!item) return;
  if (activeIndex.value === index) {
    activeIndex.value = null;
    expandedName.value = null;
    chartInstance?.dispatchAction({ type: "downplay", seriesIndex: 0, dataIndex: index });
    return;
  }
  if (activeIndex.value !== null) {
    chartInstance?.dispatchAction({ type: "downplay", seriesIndex: 0, dataIndex: activeIndex.value });
  }
  activeIndex.value = index;
  expandedName.value = item.name;
  chartInstance?.dispatchAction({ type: "highlight", seriesIndex: 0, dataIndex: index });
}

function renderChart() {
  if (!chartInstance) return;
  const hasData = categories.value.length > 0;
  chartInstance.setOption(
    {
      color: hasData ? palette.value : ["#ECEEF2"],
      tooltip: { show: false },
      series: [
        {
          name: props.type === 0 ? "支出结构" : "收入结构",
          type: "pie",
          radius: ["68%", "88%"],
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
            ? categories.value.map((item) => ({ name: item.name, value: item.value }))
            : [{ name: "暂无数据", value: 1 }],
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

  chartInstance.on("click", (params) => {
    if (typeof params.dataIndex === "number") toggleRow(params.dataIndex);
  });

  resizeObserver = new ResizeObserver(() => chartInstance?.resize());
  resizeObserver.observe(chartContainer.value);
});

watch(
  () => [props.type, ledger.activePeriodPrefix, ledger.currentBook],
  () => {
    activeIndex.value = null;
    expandedName.value = null;
  }
);

watch(categories, renderChart, { deep: true });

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

.donut-wrap {
  position: relative;
  height: 190px;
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
  gap: 2px;
  pointer-events: none;
  text-align: center;
  padding: 0 40px;
}

.donut-center__label {
  font-size: 12px;
  color: var(--ht-ink-muted);
}

.donut-center__value {
  font-size: 18px;
  font-weight: 700;
  color: var(--ht-ink);
}

.donut-center__share {
  font-size: 12px;
  color: var(--ht-ink-secondary);
}

.cat-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cat-row {
  width: 100%;
  padding: 9px 4px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;

  &.is-active {
    background: var(--ht-surface-subtle);
  }
}

.cat-row__top {
  display: grid;
  grid-template-columns: 8px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
}

.cat-row__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.cat-row__name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ht-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cat-row__share {
  font-size: 12px;
  color: var(--ht-ink-muted);
}

.cat-row__val {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ht-ink);
}

.cat-row__bar {
  display: block;
  height: 4px;
  border-radius: 999px;
  background: var(--ht-surface-subtle);
  overflow: hidden;

  i {
    display: block;
    height: 100%;
    border-radius: 999px;
  }
}

.sub-list {
  list-style: none;
  margin: 0 0 6px;
  padding: 0 4px 0 20px;
  display: flex;
  flex-direction: column;
  gap: 4px;

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 12.5px;
    color: var(--ht-ink-secondary);
  }
}

.cat-empty {
  margin: 0;
  padding: 24px 0;
  text-align: center;
  font-size: 13px;
  color: var(--ht-ink-muted);
}
</style>
