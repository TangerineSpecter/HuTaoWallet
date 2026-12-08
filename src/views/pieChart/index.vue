<script setup lang="ts">
import AccountIcon from "@/components/wallet/AccountIcon.vue";
import { walletToday } from "@/utils/walletDate";
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import echarts, { type ECharts, type SeriesOption } from "@/utils/echarts";
import { BookOpen, CalendarThree, Check, Left, Right } from "@icon-park/vue-next";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import CategoryIcon from "@/components/wallet/CategoryIcon.vue";
import NetWorthChartPanel from "@/views/pieChart/NetWorthChartPanel.vue";
import { shiftDays, shiftMonth } from "../../../server/src/walletSchedule";
import { calcChangeComparison } from "@/utils/financeAnalytics";
import { useLedgerStore, type LedgerTransaction, type RecordType } from "@/store/ledger";
import {
  MONEY_CHANNEL_PALETTE,
  MONEY_CHART_PALETTE_EXPENSE,
  MONEY_CHART_PALETTE_INCOME,
  MONEY_COLORS,
} from "@/styles/moneyColors";
import { weekLabels } from "@/views/walletDemoData";

const ledger = useLedgerStore();
const formatMoney = (value: number) => ledger.formatCurrency(value);
const baseSymbol = computed(() =>
  ledger.exchangeRates.find(item => item.code === ledger.baseCurrency)?.symbol || ledger.baseCurrency
);
const TODAY_STR = walletToday();
const [todayYear, todayMonth] = TODAY_STR.split("-").map(Number);
const calendarWeekdays = ["一", "二", "三", "四", "五", "六", "日"];

/* ── 时间粒度：年视图 / 月视图 / 日视图 ── */
type StatGranularity = "year" | "month" | "day";
const granularityTabs: { key: StatGranularity; label: string }[] = [
  { key: "year", label: "年视图" },
  { key: "month", label: "月视图" },
  { key: "day", label: "日视图" },
];
const granularity = ref<StatGranularity>("month");
const statYear = ref(todayYear);
const statMonth = ref(todayMonth);
const statDate = ref(TODAY_STR);

const dayPickerOpen = ref(false);
const dayWrapRef = ref<HTMLElement | null>(null);
const pickerYear = ref(todayYear);
const pickerMonth = ref(todayMonth);

function formatDateStr(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function txIconBoxClass(type: RecordType) {
  if (type === 0) return "ht-icon-box--expense";
  if (type === 1) return "ht-icon-box--income";
  if (type === 2) return "ht-icon-box--transfer";
  return "ht-icon-box--repay";
}

function txIconTone(type: RecordType): "expense" | "income" | "transfer" | "repay" {
  if (type === 0) return "expense";
  if (type === 1) return "income";
  if (type === 2) return "transfer";
  return "repay";
}

function recordDisplayAmount(tx: LedgerTransaction) {
  if ((tx.type === 2 || tx.type === 3) && tx.originalAmount != null && tx.originalCurrency) {
    return { amount: tx.originalAmount, currency: tx.originalCurrency };
  }
  return { amount: tx.amount, currency: tx.currency || "CNY" };
}

function shiftPeriod(delta: number) {
  if (granularity.value === "year") {
    statYear.value += delta;
    return;
  }
  if (granularity.value === "month") {
    const dt = new Date(statYear.value, statMonth.value - 1 + delta, 1);
    statYear.value = dt.getFullYear();
    statMonth.value = dt.getMonth() + 1;
    return;
  }
  const [y, m, d] = statDate.value.split("-").map(Number);
  const next = new Date(y, m - 1, d + delta);
  statDate.value = formatDateStr(next.getFullYear(), next.getMonth() + 1, next.getDate());
}

function toggleDayPicker() {
  if (!dayPickerOpen.value) {
    const [y, m] = statDate.value.split("-").map(Number);
    if (y && m) {
      pickerYear.value = y;
      pickerMonth.value = m;
    }
  }
  dayPickerOpen.value = !dayPickerOpen.value;
}

function shiftPickerMonth(delta: number) {
  const next = new Date(pickerYear.value, pickerMonth.value - 1 + delta, 1);
  pickerYear.value = next.getFullYear();
  pickerMonth.value = next.getMonth() + 1;
}

function pickDayDate(dateStr: string) {
  statDate.value = dateStr;
  const [y, m] = dateStr.split("-").map(Number);
  pickerYear.value = y;
  pickerMonth.value = m;
  dayPickerOpen.value = false;
}

function pickRelativeDay(offset: number) {
  const [y, m, d] = TODAY_STR.split("-").map(Number);
  const dt = new Date(y, m - 1, d + offset);
  pickDayDate(formatDateStr(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()));
}

const pickerCells = computed(() => {
  const year = pickerYear.value;
  const month = pickerMonth.value;
  const firstDay = new Date(year, month - 1, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const cellCount = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  return Array.from({ length: cellCount }, (_, index) => {
    const dt = new Date(year, month - 1, 1 - startOffset + index);
    const cellMonth = dt.getMonth() + 1;
    const day = dt.getDate();
    const dateStr = formatDateStr(dt.getFullYear(), cellMonth, day);
    return {
      dateStr,
      day,
      inMonth: cellMonth === month,
      isToday: dateStr === TODAY_STR,
    };
  });
});

const activeDatePrefix = computed(() => {
  if (granularity.value === "year") return `${statYear.value}`;
  if (granularity.value === "month") {
    return `${statYear.value}-${String(statMonth.value).padStart(2, "0")}`;
  }
  return statDate.value;
});

const periodLabel = computed(() => {
  if (granularity.value === "year") return `${statYear.value} 年`;
  if (granularity.value === "month") return `${statYear.value} 年 ${statMonth.value} 月`;
  return statDate.value.replace(/-/g, "/");
});

const periodWord = computed(() => {
  if (granularity.value === "year") return "本年";
  if (granularity.value === "month") return "本月";
  return "当日";
});

const daysInSelectedMonth = computed(() =>
  new Date(statYear.value, statMonth.value, 0).getDate()
);

/* ── 多账本勾选筛选 ── */
const selectedStatBooks = ref<string[]>([...ledger.books]);

watch(
  () => ledger.books,
  (nextBooks) => {
    const kept = selectedStatBooks.value.filter((name) => nextBooks.includes(name));
    selectedStatBooks.value = kept.length > 0 ? kept : [...nextBooks];
  },
  { deep: true }
);

const selectedBookSet = computed(() => new Set(selectedStatBooks.value));

const isAllBooksSelected = computed(
  () =>
    ledger.books.length > 0 &&
    ledger.books.every((name) => selectedBookSet.value.has(name))
);

function toggleStatBook(bookName: string) {
  const exists = selectedBookSet.value.has(bookName);
  if (exists) {
    if (selectedStatBooks.value.length <= 1) return;
    selectedStatBooks.value = selectedStatBooks.value.filter((b) => b !== bookName);
  } else {
    selectedStatBooks.value = [...selectedStatBooks.value, bookName];
  }
}

function selectAllBooks() {
  selectedStatBooks.value = [...ledger.books];
}

function selectCurrentBookOnly() {
  selectedStatBooks.value = [ledger.currentBook];
}

const statScopeLabel = computed(() => {
  const bookScope = isAllBooksSelected.value
    ? `全部 ${ledger.books.length} 个账本`
    : selectedStatBooks.value.length === 1
      ? selectedStatBooks.value[0]
      : `已选 ${selectedStatBooks.value.length} 个账本`;
  return `${periodLabel.value} · ${bookScope}`;
});

const chartModes = ["收支对比", "支出", "收入"] as const;
const chartMode = ref<(typeof chartModes)[number]>("收支对比");

const drillType = ref<0 | 1>(0);
const selectedParent = ref<string | null>(null);
const subRankType = ref<0 | 1>(0);
const tagStatType = ref<0 | 1>(0);

const weekChartEl = ref<HTMLDivElement>();
const cumChartEl = ref<HTMLDivElement>();
const donutChartEl = ref<HTMLDivElement>();
const subBarChartEl = ref<HTMLDivElement>();
const weekdayChartEl = ref<HTMLDivElement>();
const tagChartEl = ref<HTMLDivElement>();

let weekChart: ECharts | undefined;
let cumChart: ECharts | undefined;
let donutChart: ECharts | undefined;
let subBarChart: ECharts | undefined;
let weekdayChart: ECharts | undefined;
let tagChart: ECharts | undefined;
const observers: ResizeObserver[] = [];

const tagStats = computed(() =>
  ledger.getTagStats(tagStatType.value, selectedStatBooks.value, activeDatePrefix.value)
);

const tagTotalAmount = computed(() => tagStats.value[0]?.uniqueAmount ?? 0);

const scopedTransactions = computed(() =>
  ledger.reportTransactions.filter(
    (tx) =>
      tx.date.startsWith(activeDatePrefix.value) &&
      selectedBookSet.value.has(tx.book || "默认账本")
  )
);

const expense = computed(() =>
  Number(
    scopedTransactions.value
      .filter((t) => t.type === 0)
      .reduce((sum, t) => sum + ledger.reportAmount(t), 0)
      .toFixed(2)
  )
);
const income = computed(() =>
  Number(
    scopedTransactions.value
      .filter((t) => t.type === 1)
      .reduce((sum, t) => sum + ledger.reportAmount(t), 0)
      .toFixed(2)
  )
);
const netBalance = computed(() => Number((income.value - expense.value).toFixed(2)));

function sumScopedByPrefix(prefix: string, targetType: 0 | 1) {
  return Number(
    ledger.reportTransactions
      .filter(
        (tx) =>
          tx.type === targetType &&
          tx.date.startsWith(prefix) &&
          selectedBookSet.value.has(tx.book || "默认账本")
      )
      .reduce((sum, tx) => sum + ledger.reportAmount(tx), 0)
      .toFixed(2)
  );
}

const periodComparisons = computed(() => {
  const prefix = activeDatePrefix.value;
  if (granularity.value === "year") {
    const prevYear = String(Number(prefix) - 1);
    return {
      momLabel: "",
      yoyLabel: "较去年",
      incomeMom: null,
      expenseMom: null,
      incomeYoy: calcChangeComparison(income.value, sumScopedByPrefix(prevYear, 1)),
      expenseYoy: calcChangeComparison(expense.value, sumScopedByPrefix(prevYear, 0)),
    };
  }
  if (granularity.value === "month") {
    const prevMonth = shiftMonth(prefix, -1);
    const sameMonthLastYear = `${Number(prefix.slice(0, 4)) - 1}${prefix.slice(4)}`;
    return {
      momLabel: "环比",
      yoyLabel: "同比",
      incomeMom: calcChangeComparison(income.value, sumScopedByPrefix(prevMonth, 1)),
      expenseMom: calcChangeComparison(expense.value, sumScopedByPrefix(prevMonth, 0)),
      incomeYoy: calcChangeComparison(income.value, sumScopedByPrefix(sameMonthLastYear, 1)),
      expenseYoy: calcChangeComparison(expense.value, sumScopedByPrefix(sameMonthLastYear, 0)),
    };
  }
  const prevDay = shiftDays(prefix, -1);
  return {
    momLabel: "较昨日",
    yoyLabel: "",
    incomeMom: calcChangeComparison(income.value, sumScopedByPrefix(prevDay, 1)),
    expenseMom: calcChangeComparison(expense.value, sumScopedByPrefix(prevDay, 0)),
    incomeYoy: null,
    expenseYoy: null,
  };
});

const scopedSavingsRate = computed(() => {
  if (income.value <= 0) return 0;
  return Math.max(0, Math.round(((income.value - expense.value) / income.value) * 100));
});

const incomeRatio = computed(() => {
  const sum = income.value + expense.value;
  return sum > 0 ? (income.value / sum) * 100 : 50;
});

const thirdKpiMeta = computed(() => {
  if (granularity.value === "year") {
    const monthsElapsed = statYear.value === todayYear ? todayMonth : 12;
    return {
      label: "月均支出",
      value: formatMoney(expense.value / monthsElapsed),
      sub: `共 ${scopedTransactions.value.length} 笔流水 · ${monthsElapsed} 个月均值`,
    };
  }
  if (granularity.value === "month") {
    return {
      label: "日均支出",
      value: formatMoney(expense.value / daysInSelectedMonth.value),
      sub: `峰值星期：${weekdayLabels[peakWeekdayIndex.value]}`,
    };
  }
  const expCount = scopedTransactions.value.filter((t) => t.type === 0).length;
  return {
    label: "当日交易",
    value: `${scopedTransactions.value.length} 笔`,
    sub: expCount > 0 ? `支出 ${expCount} 笔 · 均笔 ${formatMoney(expense.value / expCount)}` : "当日暂无支出记录",
  };
});

/* 分账本对比明细 */
const bookBreakdown = computed(() => {
  const totalExp = expense.value || 1;
  return ledger.bookList
    .filter((b) => selectedBookSet.value.has(b.name))
    .map((book) => {
      const txs = scopedTransactions.value.filter(
        (tx) => (tx.book || "默认账本") === book.name
      );
      const bookInc = txs.filter((t) => t.type === 1).reduce((s, t) => s + ledger.reportAmount(t), 0);
      const bookExp = txs.filter((t) => t.type === 0).reduce((s, t) => s + ledger.reportAmount(t), 0);
      return {
        id: book.id,
        name: book.name,
        currency: book.currency,
        txCount: txs.length,
        income: Number(bookInc.toFixed(2)),
        expense: Number(bookExp.toFixed(2)),
        net: Number((bookInc - bookExp).toFixed(2)),
        expenseShare: Math.min(100, Math.round((bookExp / totalExp) * 100)),
      };
    });
});

function splitAmount(value: number) {
  if (ledger.privacyMode) return { int: "****", dec: "" };
  const fixed = Math.abs(value).toFixed(2);
  const [rawInt, dec] = fixed.split(".");
  return { int: Number(rawInt).toLocaleString("zh-CN"), dec };
}

/* 1. 主趋势图（年视图：按月 / 月视图：按周 / 日视图：近7日） */
const trendSummary = computed(() => {
  if (granularity.value === "year") {
    const labels = Array.from({ length: 12 }, (_, idx) => `${idx + 1}月`);
    const expArr = new Array(12).fill(0);
    const incArr = new Array(12).fill(0);
    for (const tx of scopedTransactions.value) {
      const mIdx = Number(tx.date.slice(5, 7)) - 1;
      if (mIdx < 0 || mIdx > 11) continue;
      if (tx.type === 0) expArr[mIdx] = Number((expArr[mIdx] + ledger.reportAmount(tx)).toFixed(2));
      if (tx.type === 1) incArr[mIdx] = Number((incArr[mIdx] + ledger.reportAmount(tx)).toFixed(2));
    }
    return {
      title: "按月收支趋势",
      subtitle: `${statYear.value} 年 1–12 月分布`,
      labels,
      expArr,
      incArr,
    };
  }

  if (granularity.value === "month") {
    const expWeeks = [0, 0, 0, 0, 0];
    const incWeeks = [0, 0, 0, 0, 0];
    for (const tx of scopedTransactions.value) {
      const day = Number(tx.date.slice(8, 10));
      const idx = day <= 7 ? 0 : day <= 14 ? 1 : day <= 21 ? 2 : day <= 28 ? 3 : 4;
      if (tx.type === 0) expWeeks[idx] = Number((expWeeks[idx] + ledger.reportAmount(tx)).toFixed(2));
      if (tx.type === 1) incWeeks[idx] = Number((incWeeks[idx] + ledger.reportAmount(tx)).toFixed(2));
    }
    return {
      title: "按周收支趋势",
      subtitle: `${statMonth.value}月每周分布`,
      labels: [...weekLabels],
      expArr: expWeeks,
      incArr: incWeeks,
    };
  }

  // 日视图：近 7 日对比（聚焦所选日期）
  const [y, m, d] = statDate.value.split("-").map(Number);
  const labels: string[] = [];
  const dateKeys: string[] = [];
  const expArr: number[] = [];
  const incArr: number[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    const dt = new Date(y, m - 1, d + offset);
    const key = formatDateStr(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    dateKeys.push(key);
    labels.push(`${dt.getMonth() + 1}/${dt.getDate()}`);
    const dayTxs = ledger.reportTransactions.filter(
      (tx) => tx.date === key && selectedBookSet.value.has(tx.book || "默认账本")
    );
    expArr.push(
      Number(dayTxs.filter((t) => t.type === 0).reduce((s, t) => s + ledger.reportAmount(t), 0).toFixed(2))
    );
    incArr.push(
      Number(dayTxs.filter((t) => t.type === 1).reduce((s, t) => s + ledger.reportAmount(t), 0).toFixed(2))
    );
  }
  return {
    title: "近 7 日收支对比",
    subtitle: `截至 ${periodLabel.value} · 聚焦当日收支节奏`,
    labels,
    expArr,
    incArr,
  };
});

/* 2. 累计收支曲线（自适应年 / 月 / 日） */
const cumulativeSeries = computed(() => {
  if (granularity.value === "year") {
    const labels: string[] = [];
    const expArr: number[] = [];
    const incArr: number[] = [];
    let cumExp = 0;
    let cumInc = 0;
    for (let m = 1; m <= 12; m++) {
      const mPrefix = `${statYear.value}-${String(m).padStart(2, "0")}`;
      const mTxs = scopedTransactions.value.filter((tx) => tx.date.startsWith(mPrefix));
      cumExp += mTxs.filter((t) => t.type === 0).reduce((s, t) => s + ledger.reportAmount(t), 0);
      cumInc += mTxs.filter((t) => t.type === 1).reduce((s, t) => s + ledger.reportAmount(t), 0);
      labels.push(`${m}月`);
      expArr.push(Number(cumExp.toFixed(2)));
      incArr.push(Number(cumInc.toFixed(2)));
    }
    return {
      title: "本年累计收支曲线",
      subtitle: `${statYear.value} 年各月收入与支出剪刀差`,
      tooltipPrefix: `${statYear.value}年`,
      interval: 1,
      labels,
      expArr,
      incArr,
    };
  }

  if (granularity.value === "month") {
    const expByDay = new Map<number, number>();
    const incByDay = new Map<number, number>();
    for (const tx of scopedTransactions.value) {
      const day = Number(tx.date.slice(8, 10));
      if (tx.type === 0) expByDay.set(day, (expByDay.get(day) || 0) + ledger.reportAmount(tx));
      if (tx.type === 1) incByDay.set(day, (incByDay.get(day) || 0) + ledger.reportAmount(tx));
    }
    let cumExp = 0;
    let cumInc = 0;
    const labels: string[] = [];
    const expArr: number[] = [];
    const incArr: number[] = [];
    const totalDays = daysInSelectedMonth.value;
    for (let d = 1; d <= totalDays; d++) {
      cumExp += expByDay.get(d) || 0;
      cumInc += incByDay.get(d) || 0;
      labels.push(`${d}日`);
      expArr.push(Number(cumExp.toFixed(2)));
      incArr.push(Number(cumInc.toFixed(2)));
    }
    return {
      title: "本月累计收支曲线",
      subtitle: `${statMonth.value}月收入与支出剪刀差`,
      tooltipPrefix: `${statMonth.value}月`,
      interval: 6,
      labels,
      expArr,
      incArr,
    };
  }

  const [y, m, d] = statDate.value.split("-").map(Number);
  const labels: string[] = [];
  const expArr: number[] = [];
  const incArr: number[] = [];
  let cumExp = 0;
  let cumInc = 0;
  for (let offset = -6; offset <= 0; offset++) {
    const dt = new Date(y, m - 1, d + offset);
    const key = formatDateStr(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    const dayTxs = ledger.reportTransactions.filter(
      (tx) => tx.date === key && selectedBookSet.value.has(tx.book || "默认账本")
    );
    cumExp += dayTxs.filter((t) => t.type === 0).reduce((s, t) => s + ledger.reportAmount(t), 0);
    cumInc += dayTxs.filter((t) => t.type === 1).reduce((s, t) => s + ledger.reportAmount(t), 0);
    labels.push(`${dt.getMonth() + 1}/${dt.getDate()}`);
    expArr.push(Number(cumExp.toFixed(2)));
    incArr.push(Number(cumInc.toFixed(2)));
  }
  return {
    title: "近 7 日累计走势",
    subtitle: "最近 7 天累计收支差额",
    tooltipPrefix: "",
    interval: 0,
    labels,
    expArr,
    incArr,
  };
});

/* 3. 一级 / 二级分类下钻数据 */
const hierarchyData = computed(() =>
  ledger.getCategoryHierarchy(drillType.value, selectedStatBooks.value, activeDatePrefix.value)
);

const rankHierarchyData = computed(() =>
  ledger.getCategoryHierarchy(subRankType.value, selectedStatBooks.value, activeDatePrefix.value)
);

watch(hierarchyData, (list) => {
  if (selectedParent.value && !list.some((item) => item.name === selectedParent.value)) {
    selectedParent.value = null;
  }
});

const activeParentItem = computed(() => {
  if (!selectedParent.value) return null;
  return hierarchyData.value.find((item) => item.name === selectedParent.value) || null;
});

const drillPalette = computed(() =>
  drillType.value === 0
    ? [...MONEY_CHART_PALETTE_EXPENSE]
    : [...MONEY_CHART_PALETTE_INCOME]
);

const donutDisplayItems = computed(() => {
  if (activeParentItem.value) {
    const parentTotal = activeParentItem.value.value || 1;
    return activeParentItem.value.subCategories.map((sub) => ({
      name: sub.name,
      value: sub.value,
      share: (sub.value / parentTotal) * 100,
      subCount: 0,
    }));
  }
  const total = hierarchyData.value.reduce((s, i) => s + i.value, 0) || 1;
  return hierarchyData.value.map((item) => ({
    name: item.name,
    value: item.value,
    share: (item.value / total) * 100,
    subCount: item.subCategories.length,
  }));
});

const donutTotal = computed(() =>
  donutDisplayItems.value.reduce((s, item) => s + item.value, 0)
);

function switchDrillType(type: 0 | 1) {
  drillType.value = type;
  selectedParent.value = null;
}

function drillInto(name: string) {
  if (!selectedParent.value) {
    const match = hierarchyData.value.find((c) => c.name === name);
    if (match && match.subCategories.length > 0) {
      selectedParent.value = name;
    }
  }
}

/* 4. 二级分类 Top 排行 */
const flatSubCategories = computed(() => {
  const list = rankHierarchyData.value.flatMap((parent) =>
    parent.subCategories.map((sub) => ({
      name: sub.name,
      parent: parent.name,
      value: sub.value,
    }))
  );
  return list.sort((a, b) => b.value - a.value).slice(0, 8);
});

/* 5. 星期消费分布 */
const weekdayLabels = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const weekdayExpenses = computed(() => {
  const sums = [0, 0, 0, 0, 0, 0, 0];
  for (const tx of scopedTransactions.value) {
    if (tx.type !== 0) continue;
    const [y, m, d] = tx.date.split("-").map(Number);
    const idx = (new Date(y, m - 1, d).getDay() + 6) % 7;
    sums[idx] = Number((sums[idx] + ledger.reportAmount(tx)).toFixed(2));
  }
  return sums;
});

const peakWeekdayIndex = computed(() => {
  let maxIdx = 0;
  weekdayExpenses.value.forEach((v, idx) => {
    if (v > weekdayExpenses.value[maxIdx]) maxIdx = idx;
  });
  return maxIdx;
});

/* 6. 支付账户支出渠道分布 */
const channelDistribution = computed(() => {
  const map = new Map<string, { amount: number; count: number }>();
  for (const tx of scopedTransactions.value) {
    if (tx.type !== 0) continue;
    const cur = map.get(tx.account) || { amount: 0, count: 0 };
    cur.amount += ledger.reportAmount(tx);
    cur.count += 1;
    map.set(tx.account, cur);
  }
  const total = Array.from(map.values()).reduce((s, v) => s + v.amount, 0) || 1;
  const colors = MONEY_CHANNEL_PALETTE;
  return ledger.accounts
    .map((acc, idx) => {
      const info = map.get(acc.name) || { amount: 0, count: 0 };
      return {
        name: acc.name,
        remark: acc.remark,
        path: acc.path,
        amount: Number(info.amount.toFixed(2)),
        count: info.count,
        share: (info.amount / total) * 100,
        color: colors[idx % colors.length],
      };
    })
    .sort((a, b) => b.amount - a.amount);
});

const tooltipBase = {
  backgroundColor: "#ffffff",
  borderColor: "rgba(20, 21, 24, 0.08)",
  borderWidth: 1,
  padding: [10, 14],
  extraCssText: "box-shadow: 0 12px 28px rgba(20, 21, 24, 0.08); border-radius: 10px;",
  textStyle: { color: "#141518", fontSize: 12.5 },
};

function renderWeekChart() {
  if (!weekChart) return;
  const { labels, expArr, incArr } = trendSummary.value;
  const series: SeriesOption[] = [];

  if (chartMode.value !== "支出") {
    series.push({
      name: "收入",
      type: "bar",
      barMaxWidth: granularity.value === "year" ? 16 : 24,
      data: incArr,
      itemStyle: { color: MONEY_COLORS.income, borderRadius: [6, 6, 0, 0] },
    });
  }
  if (chartMode.value !== "收入") {
    series.push({
      name: "支出",
      type: "bar",
      barMaxWidth: granularity.value === "year" ? 16 : 24,
      data: expArr,
      itemStyle: { color: MONEY_COLORS.expense, borderRadius: [6, 6, 0, 0] },
    });
  }

  weekChart.setOption(
    {
      animationDuration: 360,
      grid: { top: 18, left: 4, right: 8, bottom: 6, containLabel: true },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        confine: true,
        axisPointer: { type: "shadow" },
        formatter(params: unknown) {
          const items = params as Array<{ seriesName: string; value: number; axisValueLabel: string }>;
          if (!items.length) return "";
          const head = `<div style="font-size:11px;color:#969aa3;margin-bottom:5px;">${items[0].axisValueLabel}</div>`;
          const body = items.map((item) => {
            const color = item.seriesName === "收入" ? MONEY_COLORS.income : MONEY_COLORS.expense;
            const prefix = item.seriesName === "收入" ? "+" : "-";
            return `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:3px;">
              <span style="color:#5e626b;font-size:12px;">${item.seriesName}</span>
              <strong style="color:${color};font-variant-numeric:tabular-nums;">${prefix}${formatMoney(item.value)}</strong>
            </div>`;
          });
          return head + body.join("");
        },
      },
      xAxis: {
        type: "category",
        data: labels,
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: { color: "#969aa3", interval: 0, fontSize: 11.5, margin: 10 },
      },
      yAxis: {
        type: "value",
        splitNumber: 4,
        axisLabel: {
          color: "#969aa3",
          fontSize: 11.5,
          formatter: (v: number) => (ledger.privacyMode ? "****" : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`),
        },
        splitLine: { lineStyle: { color: "rgba(20, 21, 24, 0.06)", type: "dashed" } },
      },
      series,
    },
    true
  );
}

function renderCumChart() {
  if (!cumChart) return;
  const { labels, expArr, incArr, tooltipPrefix, interval } = cumulativeSeries.value;
  cumChart.setOption(
    {
      animationDuration: 360,
      grid: { top: 18, left: 4, right: 10, bottom: 6, containLabel: true },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        confine: true,
        formatter(params: unknown) {
          const items = params as Array<{ dataIndex: number; axisValueLabel: string }>;
          const idx = items[0]?.dataIndex ?? 0;
          const inc = incArr[idx] || 0;
          const exp = expArr[idx] || 0;
          const net = inc - exp;
          return `<div style="font-size:11px;color:#969aa3;margin-bottom:5px;">截至 ${tooltipPrefix}${items[0]?.axisValueLabel}</div>
            <div style="display:flex;justify-content:space-between;gap:16px;margin-bottom:3px;">
              <span style="color:#5e626b;font-size:12px;">累计收入</span>
              <strong style="color:${MONEY_COLORS.income};font-variant-numeric:tabular-nums;">+${formatMoney(inc)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;gap:16px;margin-bottom:3px;">
              <span style="color:#5e626b;font-size:12px;">累计支出</span>
              <strong style="color:${MONEY_COLORS.expense};font-variant-numeric:tabular-nums;">-${formatMoney(exp)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;gap:16px;padding-top:4px;border-top:1px solid rgba(20,21,24,0.08);">
              <span style="color:#5e626b;font-size:12px;">累计结余</span>
              <strong style="color:#141518;font-variant-numeric:tabular-nums;">${formatMoney(net)}</strong>
            </div>`;
        },
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: labels,
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: { color: "#969aa3", fontSize: 11, interval },
      },
      yAxis: {
        type: "value",
        splitNumber: 4,
        axisLabel: {
          color: "#969aa3",
          fontSize: 11.5,
          formatter: (v: number) => (ledger.privacyMode ? "****" : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`),
        },
        splitLine: { lineStyle: { color: "rgba(20, 21, 24, 0.06)", type: "dashed" } },
      },
      series: [
        {
          name: "累计收入",
          type: "line",
          step: "end",
          showSymbol: false,
          lineStyle: { color: MONEY_COLORS.income, width: 2.4 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(108, 223, 183, 0.2)" },
              { offset: 1, color: "rgba(108, 223, 183, 0.0)" },
            ]),
          },
          data: incArr,
        },
        {
          name: "累计支出",
          type: "line",
          smooth: 0.28,
          showSymbol: false,
          lineStyle: { color: MONEY_COLORS.expense, width: 2.4 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(232, 128, 123, 0.18)" },
              { offset: 1, color: "rgba(232, 128, 123, 0.0)" },
            ]),
          },
          data: expArr,
        },
      ],
    },
    true
  );
}

function renderDonutChart() {
  if (!donutChart) return;
  donutChart.setOption(
    {
      color: drillPalette.value,
      tooltip: {
        ...tooltipBase,
        trigger: "item",
        confine: true,
        formatter(params: unknown) {
          const p = params as { name: string; value: number; percent: number };
          const color = drillType.value === 0 ? MONEY_COLORS.expense : MONEY_COLORS.income;
          return `<div style="font-size:12px;color:#5e626b;margin-bottom:2px;">${echarts.format.encodeHTML(p.name)} (${p.percent}%)</div>
                  <strong style="color:${color};font-variant-numeric:tabular-nums;">${formatMoney(p.value)}</strong>`;
        },
      },
      series: [
        {
          type: "pie",
          radius: ["64%", "88%"],
          center: ["50%", "50%"],
          padAngle: 2,
          label: { show: false },
          labelLine: { show: false },
          itemStyle: { borderRadius: 5, borderColor: "#ffffff", borderWidth: 2 },
          data: donutDisplayItems.value.map((i) => ({ name: i.name, value: i.value })),
        },
      ],
    },
    true
  );
}

function renderSubBarChart() {
  if (!subBarChart) return;
  const list = [...flatSubCategories.value].reverse();
  const color = subRankType.value === 0 ? MONEY_COLORS.expense : MONEY_COLORS.income;
  subBarChart.setOption(
    {
      animationDuration: 340,
      grid: { top: 6, left: 4, right: 56, bottom: 4, containLabel: true },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        confine: true,
        axisPointer: { type: "shadow" },
        formatter(params: unknown) {
          const items = params as Array<{ dataIndex: number; value: number }>;
          const row = list[items[0]?.dataIndex ?? 0];
          if (!row) return "";
          return `<div style="font-size:11px;color:#969aa3;margin-bottom:3px;">${echarts.format.encodeHTML(row.parent)} / ${echarts.format.encodeHTML(row.name)}</div>
                  <strong style="color:${color};font-variant-numeric:tabular-nums;">${formatMoney(row.value)}</strong>`;
        },
      },
      xAxis: {
        type: "value",
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { lineStyle: { color: "rgba(20, 21, 24, 0.05)", type: "dashed" } },
      },
      yAxis: {
        type: "category",
        data: list.map((i) => i.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: "#141518", fontSize: 12, fontWeight: 500 },
      },
      series: [
        {
          type: "bar",
          barWidth: 12,
          data: list.map((i) => i.value),
          itemStyle: { color, borderRadius: [0, 6, 6, 0] },
          label: {
            show: true,
            position: "right",
            color: "#5e626b",
            fontSize: 11.5,
            formatter: (p: { value: number }) => ledger.formatCurrency(p.value),
          },
        },
      ],
    },
    true
  );
}

function renderWeekdayChart() {
  if (!weekdayChart) return;
  const vals = weekdayExpenses.value;
  const peakIdx = peakWeekdayIndex.value;
  weekdayChart.setOption(
    {
      animationDuration: 340,
      grid: { top: 18, left: 4, right: 8, bottom: 6, containLabel: true },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        confine: true,
        axisPointer: { type: "shadow" },
        formatter(params: unknown) {
          const items = params as Array<{ axisValueLabel: string; value: number }>;
          const item = items[0];
          if (!item) return "";
          return `<div style="font-size:11px;color:#969aa3;margin-bottom:3px;">${periodLabel.value} · ${item.axisValueLabel}</div>
                  <strong style="color:${MONEY_COLORS.expense};font-variant-numeric:tabular-nums;">-${formatMoney(item.value)}</strong>`;
        },
      },
      xAxis: {
        type: "category",
        data: weekdayLabels,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: "#969aa3", fontSize: 11.5, margin: 10 },
      },
      yAxis: {
        type: "value",
        splitNumber: 3,
        axisLabel: {
          color: "#969aa3",
          fontSize: 11.5,
          formatter: (v: number) => (ledger.privacyMode ? "****" : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`),
        },
        splitLine: { lineStyle: { color: "rgba(20, 21, 24, 0.06)", type: "dashed" } },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 26,
          data: vals.map((v, idx) => ({
            value: v,
            itemStyle: {
              color: idx === peakIdx ? MONEY_COLORS.expense : MONEY_COLORS.expenseSoft,
              borderRadius: [6, 6, 0, 0],
            },
          })),
        },
      ],
    },
    true
  );
}

function renderTagChart() {
  if (!tagChart) return;
  const list = [...tagStats.value].reverse();
  tagChart.setOption(
    {
      animationDuration: 340,
      grid: { top: 8, left: 4, right: 64, bottom: 4, containLabel: true },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        confine: true,
        axisPointer: { type: "shadow" },
        formatter(params: unknown) {
          const items = params as Array<{ dataIndex: number }>;
          const row = list[items[0]?.dataIndex ?? 0];
          if (!row) return "";
          const prefix = tagStatType.value === 0 ? "-" : "+";
          const valColor = tagStatType.value === 0 ? MONEY_COLORS.expense : MONEY_COLORS.income;
          return `<div style="font-size:11.5px;color:#5e626b;margin-bottom:3px;">#${echarts.format.encodeHTML(row.name)} · ${row.count} 笔 (${row.share.toFixed(1)}%)</div>
                  <strong style="color:${valColor};font-variant-numeric:tabular-nums;">${prefix}${formatMoney(row.amount)}</strong>`;
        },
      },
      xAxis: {
        type: "value",
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        splitLine: { lineStyle: { color: "rgba(20, 21, 24, 0.05)", type: "dashed" } },
      },
      yAxis: {
        type: "category",
        data: list.map((i) => `#${i.name}`),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: "#141518", fontSize: 12, fontWeight: 550 },
      },
      series: [
        {
          type: "bar",
          barWidth: 13,
          data: list.map((i) => ({
            value: i.amount,
            itemStyle: { color: i.color, borderRadius: [0, 6, 6, 0] },
          })),
          label: {
            show: true,
            position: "right",
            color: "#5e626b",
            fontSize: 11.5,
            formatter: (p: unknown) => {
              const val = (p as { value: number }).value;
              return ledger.formatCurrency(val);
            },
          },
        },
      ],
    },
    true
  );
}

function observe(el: HTMLElement | undefined, instance: ECharts | undefined) {
  if (!el || !instance) return;
  const ro = new ResizeObserver(() => instance.resize());
  ro.observe(el);
  observers.push(ro);
}

function handleDocumentClick(event: MouseEvent) {
  if (!dayPickerOpen.value) return;
  const target = event.target as Node;
  if (dayWrapRef.value && !dayWrapRef.value.contains(target)) {
    dayPickerOpen.value = false;
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && dayPickerOpen.value) {
    dayPickerOpen.value = false;
  }
}

onMounted(() => {
  document.addEventListener("click", handleDocumentClick);
  window.addEventListener("keydown", handleKeydown);
  if (weekChartEl.value) {
    weekChart = echarts.init(weekChartEl.value);
    renderWeekChart();
    observe(weekChartEl.value, weekChart);
  }
  if (cumChartEl.value) {
    cumChart = echarts.init(cumChartEl.value);
    renderCumChart();
    observe(cumChartEl.value, cumChart);
  }
  if (donutChartEl.value) {
    donutChart = echarts.init(donutChartEl.value);
    renderDonutChart();
    donutChart.on("click", (params) => {
      if (typeof params.name === "string") drillInto(params.name);
    });
    observe(donutChartEl.value, donutChart);
  }
  if (subBarChartEl.value) {
    subBarChart = echarts.init(subBarChartEl.value);
    renderSubBarChart();
    observe(subBarChartEl.value, subBarChart);
  }
  if (weekdayChartEl.value) {
    weekdayChart = echarts.init(weekdayChartEl.value);
    renderWeekdayChart();
    observe(weekdayChartEl.value, weekdayChart);
  }
  if (tagChartEl.value) {
    tagChart = echarts.init(tagChartEl.value);
    renderTagChart();
    observe(tagChartEl.value, tagChart);
  }
});

watch([chartMode, trendSummary, () => ledger.privacyMode], renderWeekChart, { deep: true });
watch([cumulativeSeries, () => ledger.privacyMode], renderCumChart, { deep: true });
watch([drillType, selectedParent, hierarchyData, () => ledger.privacyMode], renderDonutChart, { deep: true });
watch([subRankType, flatSubCategories, () => ledger.privacyMode], renderSubBarChart, { deep: true });
watch([weekdayExpenses, () => ledger.privacyMode], renderWeekdayChart, { deep: true });
watch(
  [tagStatType, tagStats, () => ledger.privacyMode],
  async () => {
    await nextTick();
    tagChart?.resize();
    renderTagChart();
  },
  { deep: true }
);

onUnmounted(() => {
  document.removeEventListener("click", handleDocumentClick);
  window.removeEventListener("keydown", handleKeydown);
  observers.forEach((o) => o.disconnect());
  weekChart?.dispose();
  cumChart?.dispose();
  donutChart?.dispose();
  subBarChart?.dispose();
  weekdayChart?.dispose();
  tagChart?.dispose();
});
</script>

<template>
  <WalletPage
    title="统计"
    description="支持按年 / 月 / 日三视图与多账本勾选，透视收支趋势与分类明细。"
    :scope="statScopeLabel"
  >
    <template #actions>
      <div class="stat-time-controls">
        <!-- 年 / 月 / 日 视图切换 -->
        <div class="ht-seg" role="tablist" aria-label="切换统计时间视图">
          <button
            v-for="tab in granularityTabs"
            :key="tab.key"
            type="button"
            role="tab"
            :aria-selected="granularity === tab.key"
            :class="{ 'is-active': granularity === tab.key }"
            @click="
              granularity = tab.key;
              dayPickerOpen = false;
            "
          >
            {{ tab.label }}
          </button>
        </div>

        <!-- 时段翻页 / 日视图定制日历选择 -->
        <div class="period-stepper">
          <button
            type="button"
            class="stepper-btn"
            :aria-label="granularity === 'year' ? '上一年' : granularity === 'month' ? '上一月' : '前一天'"
            @click="shiftPeriod(-1)"
          >
            <Left theme="outline" size="13" :stroke-width="3.2" />
          </button>

          <div v-if="granularity === 'day'" class="day-picker-wrap" ref="dayWrapRef">
            <button
              type="button"
              class="day-trigger tnum"
              :class="{ 'is-open': dayPickerOpen }"
              :aria-expanded="dayPickerOpen"
              @click="toggleDayPicker"
            >
              <CalendarThree theme="outline" size="14" :stroke-width="3.2" />
              <span>{{ periodLabel }}</span>
              <span v-if="statDate === TODAY_STR" class="today-chip">今天</span>
            </button>

            <Transition name="picker-pop">
              <div v-if="dayPickerOpen" class="day-popover" role="dialog" aria-label="选择统计日期">
                <div class="dp-head">
                  <button type="button" class="dp-nav" aria-label="上个月" @click="shiftPickerMonth(-1)">
                    <Left theme="outline" size="13" :stroke-width="3.2" />
                  </button>
                  <span class="dp-title tnum">{{ pickerYear }} 年 {{ pickerMonth }} 月</span>
                  <button type="button" class="dp-nav" aria-label="下个月" @click="shiftPickerMonth(1)">
                    <Right theme="outline" size="13" :stroke-width="3.2" />
                  </button>
                </div>

                <div class="dp-weekdays" aria-hidden="true">
                  <span v-for="w in calendarWeekdays" :key="w">{{ w }}</span>
                </div>

                <div class="dp-grid">
                  <button
                    v-for="cell in pickerCells"
                    :key="cell.dateStr"
                    type="button"
                    class="dp-cell tnum"
                    :class="{
                      'is-outside': !cell.inMonth,
                      'is-today': cell.isToday,
                      'is-selected': statDate === cell.dateStr,
                    }"
                    @click="pickDayDate(cell.dateStr)"
                  >
                    {{ cell.day }}
                  </button>
                </div>

                <div class="dp-footer">
                  <button type="button" class="dp-quick" @click="pickRelativeDay(-2)">前天</button>
                  <button type="button" class="dp-quick" @click="pickRelativeDay(-1)">昨天</button>
                  <button type="button" class="dp-quick dp-quick--today" @click="pickRelativeDay(0)">今天</button>
                </div>
              </div>
            </Transition>
          </div>
          <span v-else class="period-text tnum">{{ periodLabel }}</span>

          <button
            type="button"
            class="stepper-btn"
            :aria-label="granularity === 'year' ? '下一年' : granularity === 'month' ? '下一月' : '后一天'"
            @click="shiftPeriod(1)"
          >
            <Right theme="outline" size="13" :stroke-width="3.2" />
          </button>
        </div>
      </div>
    </template>

    <!-- 多账本勾选筛选条 -->
    <section class="book-filter-bar" aria-label="选择参与统计的账本">
      <div class="book-filter-bar__head">
        <span class="book-filter-title">
          <BookOpen theme="outline" size="15" :stroke-width="3.2" />
          <span>统计账本</span>
        </span>
        <span class="book-filter-count tnum">
          已选 {{ selectedStatBooks.length }} / {{ ledger.bookList.length }}
        </span>
      </div>

      <div class="book-filter-pills" role="group" aria-label="多账本勾选列表">
        <button
          v-for="book in ledger.bookList"
          :key="book.id"
          type="button"
          class="book-check-pill"
          :class="{ 'is-checked': selectedBookSet.has(book.name) }"
          :aria-pressed="selectedBookSet.has(book.name)"
          @click="toggleStatBook(book.name)"
        >
          <span class="book-check-box" aria-hidden="true">
            <Check
              v-if="selectedBookSet.has(book.name)"
              theme="outline"
              size="11"
              :stroke-width="4"
            />
          </span>
          <span class="book-check-name">{{ book.name }}</span>
          <span class="book-check-curr tnum">{{ book.currency }}</span>
        </button>
      </div>

      <div class="book-filter-quick">
        <button
          type="button"
          class="quick-scope-btn"
          :class="{ 'is-active': isAllBooksSelected }"
          @click="selectAllBooks"
        >
          全选账本
        </button>
        <button
          type="button"
          class="quick-scope-btn"
          :class="{ 'is-active': selectedStatBooks.length === 1 && selectedStatBooks[0] === ledger.currentBook }"
          @click="selectCurrentBookOnly"
        >
          仅 {{ ledger.currentBook }}
        </button>
      </div>
    </section>

    <!-- Row 1: 收支概览 -->
    <WalletPanel title="收支概览" :subtitle="`${periodLabel} · 共 ${scopedTransactions.length} 笔流水`">
      <div class="stat-hero">
        <div>
          <div class="stat-hero__label">
            {{ periodWord }}净结余
            <span class="save-pill tnum">结余率 {{ scopedSavingsRate }}%</span>
          </div>
          <div class="stat-hero__val tnum">
            <span class="sym">{{ netBalance < 0 && !ledger.privacyMode ? "-" : "" }}{{ baseSymbol }}</span>
            <span class="int">{{ splitAmount(netBalance).int }}</span>
            <span v-if="splitAmount(netBalance).dec" class="dec">.{{ splitAmount(netBalance).dec }}</span>
          </div>
        </div>

        <div class="stat-hero__ratio">
          <div class="ratio-meta tnum">
            <span><i class="dot dot--income" /> 收入 {{ incomeRatio.toFixed(0) }}%</span>
            <span><i class="dot dot--expense" /> 支出 {{ (100 - incomeRatio).toFixed(0) }}%</span>
          </div>
          <div class="ratio-bar" aria-hidden="true">
            <span class="ratio-bar__in" :style="{ width: incomeRatio + '%' }" />
            <span class="ratio-bar__out" :style="{ width: 100 - incomeRatio + '%' }" />
          </div>
        </div>
      </div>

      <dl class="ht-kpi-strip">
        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--income" />
            {{ periodWord }}总收入
          </dt>
          <dd class="ht-kpi-val ht-kpi-val--income tnum">{{ formatMoney(income) }}</dd>
          <dd class="ht-kpi-sub tnum">
            <span
              v-if="periodComparisons.incomeMom?.hasBaseline && periodComparisons.incomeMom.percent !== null"
              class="cmp-chip"
              :class="periodComparisons.incomeMom.percent >= 0 ? 'cmp-chip--good' : 'cmp-chip--warn'"
            >
              {{ periodComparisons.momLabel }} {{ periodComparisons.incomeMom.percent >= 0 ? "+" : "" }}{{ periodComparisons.incomeMom.percent }}%
            </span>
            <span
              v-if="periodComparisons.incomeYoy?.hasBaseline && periodComparisons.incomeYoy.percent !== null"
              class="cmp-chip"
              :class="periodComparisons.incomeYoy.percent >= 0 ? 'cmp-chip--good' : 'cmp-chip--warn'"
            >
              {{ periodComparisons.yoyLabel }} {{ periodComparisons.incomeYoy.percent >= 0 ? "+" : "" }}{{ periodComparisons.incomeYoy.percent }}%
            </span>
            <span v-if="!periodComparisons.incomeMom?.hasBaseline && !periodComparisons.incomeYoy?.hasBaseline">
              {{ ledger.getCategoryHierarchy(1, selectedStatBooks, activeDatePrefix).length }} 个一级收入类
            </span>
          </dd>
        </div>

        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--expense" />
            {{ periodWord }}总支出
          </dt>
          <dd class="ht-kpi-val ht-kpi-val--expense tnum">{{ formatMoney(expense) }}</dd>
          <dd class="ht-kpi-sub tnum">
            <span
              v-if="periodComparisons.expenseMom?.hasBaseline && periodComparisons.expenseMom.percent !== null"
              class="cmp-chip"
              :class="periodComparisons.expenseMom.percent <= 0 ? 'cmp-chip--good' : 'cmp-chip--warn'"
            >
              {{ periodComparisons.momLabel }} {{ periodComparisons.expenseMom.percent >= 0 ? "+" : "" }}{{ periodComparisons.expenseMom.percent }}%
            </span>
            <span
              v-if="periodComparisons.expenseYoy?.hasBaseline && periodComparisons.expenseYoy.percent !== null"
              class="cmp-chip"
              :class="periodComparisons.expenseYoy.percent <= 0 ? 'cmp-chip--good' : 'cmp-chip--warn'"
            >
              {{ periodComparisons.yoyLabel }} {{ periodComparisons.expenseYoy.percent >= 0 ? "+" : "" }}{{ periodComparisons.expenseYoy.percent }}%
            </span>
            <span v-if="!periodComparisons.expenseMom?.hasBaseline && !periodComparisons.expenseYoy?.hasBaseline">
              {{ hierarchyData.length }} 个一级类 /
              {{ hierarchyData.reduce((s, c) => s + c.subCategories.length, 0) }} 个二级类
            </span>
          </dd>
        </div>

        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--ink" />
            {{ thirdKpiMeta.label }}
          </dt>
          <dd class="ht-kpi-val tnum">{{ thirdKpiMeta.value }}</dd>
          <dd class="ht-kpi-sub tnum">{{ thirdKpiMeta.sub }}</dd>
        </div>
      </dl>

      <!-- 勾选多个账本时展示分账本对比明细 -->
      <div v-if="bookBreakdown.length > 1" class="book-compare-strip">
        <div v-for="bk in bookBreakdown" :key="bk.id" class="book-compare-card">
          <div class="book-compare-card__head">
            <span class="book-compare-card__name">{{ bk.name }}</span>
            <span class="book-compare-card__share tnum">占支出 {{ bk.expenseShare }}%</span>
          </div>
          <div class="book-compare-card__nums tnum">
            <span class="amt-in">+{{ formatMoney(bk.income) }}</span>
            <span class="amt-out">-{{ formatMoney(bk.expense) }}</span>
          </div>
          <div class="book-compare-bar" aria-hidden="true">
            <span :style="{ width: bk.expenseShare + '%' }" />
          </div>
        </div>
      </div>
    </WalletPanel>

    <!-- 净资产与资产负债历史走势 -->
    <NetWorthChartPanel :stat-year="statYear" />

    <!-- 日视图专属：当日账单明细 -->
    <WalletPanel
      v-if="granularity === 'day'"
      title="当日账单明细"
      :subtitle="`${periodLabel} · ${scopedTransactions.length} 笔记录`"
    >
      <ul v-if="scopedTransactions.length" class="ht-list">
        <li v-for="tx in scopedTransactions" :key="tx.id" class="ht-row day-tx-row">
          <div class="ht-row__identity">
            <span class="ht-icon-box" :class="txIconBoxClass(tx.type)">
              <CategoryIcon :icon="tx.icon" :tone="txIconTone(tx.type)" :size="18" />
            </span>
            <div>
              <div class="ht-row__title">
                {{ tx.name }}
                <span class="day-book-pill">{{ tx.book || "默认账本" }}</span>
                <span v-if="tx.subCategory" class="day-cat-pill">{{ tx.category }} · {{ tx.subCategory }}</span>
              </div>
              <div class="ht-row__sub">{{ tx.remark }}</div>
            </div>
          </div>

          <strong
            class="day-tx-amt tnum"
            :class="{
              'amt-out': tx.type === 0,
              'amt-in': tx.type === 1,
              'amt-tr': tx.type === 2,
              'amt-rp': tx.type === 3,
            }"
          >
            {{ tx.type === 1 ? "+" : tx.type === 0 ? "-" : "" }}{{ ledger.formatCurrency(recordDisplayAmount(tx).amount, recordDisplayAmount(tx).currency) }}
          </strong>
        </li>
      </ul>
      <div v-else class="day-empty">
        <span>所选账本在 {{ periodLabel }} 暂无收支记录</span>
        <button type="button" class="quick-scope-btn is-active" @click="ledger.openRecordModal()">
          记一笔
        </button>
      </div>
    </WalletPanel>

    <!-- Row 2: 按月/按周/近7日柱状图 + 累计收支曲线 -->
    <div class="stat-grid-2">
      <WalletPanel :title="trendSummary.title" :subtitle="trendSummary.subtitle">
        <template #actions>
          <div class="ht-seg" role="group" aria-label="选择图表模式">
            <button
              v-for="option in chartModes"
              :key="option"
              type="button"
              :class="{ 'is-active': chartMode === option }"
              @click="chartMode = option"
            >
              {{ option }}
            </button>
          </div>
        </template>
        <div ref="weekChartEl" class="chart-box" />
      </WalletPanel>

      <WalletPanel :title="cumulativeSeries.title" :subtitle="cumulativeSeries.subtitle">
        <div ref="cumChartEl" class="chart-box" />
      </WalletPanel>
    </div>

    <!-- Row 3: 一级 -> 二级分类下钻分析 + 二级分类 Top 排行 -->
    <div class="stat-grid-2">
      <WalletPanel
        :title="selectedParent ? `${selectedParent} · 二级分类明细` : '一 / 二级分类下钻'"
        :subtitle="selectedParent ? '点击返回查看全部分类' : '点击分类可下钻二级明细'"
      >
        <template #actions>
          <div class="drill-actions">
            <button
              v-if="selectedParent"
              type="button"
              class="back-btn"
              @click="selectedParent = null"
            >
              <Left theme="outline" size="12" :stroke-width="3.4" />
              <span>返回一级</span>
            </button>
            <div class="ht-seg" role="group" aria-label="选择收支维度">
              <button type="button" :class="{ 'is-active': drillType === 0 }" @click="switchDrillType(0)">
                支出
              </button>
              <button type="button" :class="{ 'is-active': drillType === 1 }" @click="switchDrillType(1)">
                收入
              </button>
            </div>
          </div>
        </template>

        <div class="drill-layout">
          <div class="donut-wrap">
            <div ref="donutChartEl" class="donut-canvas" />
            <div class="donut-center">
              <span class="donut-center__label">
                {{ selectedParent ? selectedParent : (drillType === 0 ? "总支出" : "总收入") }}
              </span>
              <strong
                class="donut-center__val tnum"
                :class="drillType === 0 ? 'amt-out' : 'amt-in'"
              >
                {{ formatMoney(donutTotal) }}
              </strong>
            </div>
          </div>

          <ul class="ht-list drill-list">
            <li
              v-for="(item, idx) in donutDisplayItems"
              :key="item.name"
              class="drill-row"
              :class="{ 'is-clickable': !selectedParent && item.subCount > 0 }"
              @click="drillInto(item.name)"
            >
              <div class="drill-row__left">
                <span class="cat-dot" :style="{ background: drillPalette[idx % drillPalette.length] }" />
                <span class="drill-row__name">{{ item.name }}</span>
                <span v-if="!selectedParent && item.subCount > 0" class="sub-count-chip tnum">
                  {{ item.subCount }} 项
                  <Right theme="outline" size="11" :stroke-width="3.2" />
                </span>
              </div>

              <div class="drill-row__right tnum">
                <strong :class="drillType === 0 ? 'amt-out' : 'amt-in'">
                  {{ formatMoney(item.value) }}
                </strong>
                <span class="cat-share">{{ item.share.toFixed(1) }}%</span>
              </div>
            </li>
          </ul>
        </div>
      </WalletPanel>

      <WalletPanel title="二级分类 Top 排行" subtitle="细分类别金额对比">
        <template #actions>
          <div class="ht-seg" role="group" aria-label="选择二级分类维度">
            <button type="button" :class="{ 'is-active': subRankType === 0 }" @click="subRankType = 0">
              支出
            </button>
            <button type="button" :class="{ 'is-active': subRankType === 1 }" @click="subRankType = 1">
              收入
            </button>
          </div>
        </template>
        <div ref="subBarChartEl" class="chart-box chart-box--tall" />
      </WalletPanel>
    </div>

    <!-- Row 4: 星期消费分布 + 支付账户渠道分布 -->
    <div class="stat-grid-2">
      <WalletPanel title="星期消费分布" :subtitle="`峰值集中在${weekdayLabels[peakWeekdayIndex]}`">
        <div ref="weekdayChartEl" class="chart-box chart-box--sm" />
      </WalletPanel>

      <WalletPanel title="支付渠道占比" :subtitle="`${periodWord}支出按账户统计`">
        <div class="channel-bar" aria-hidden="true">
          <span
            v-for="ch in channelDistribution"
            :key="ch.name"
            :style="{ width: ch.share + '%', background: ch.color }"
          />
        </div>

        <ul class="ht-list">
          <li v-for="ch in channelDistribution" :key="ch.name" class="ht-row">
            <div class="ht-row__identity">
              <span class="ht-icon-box">
                <AccountIcon class="ht-svg" :icon="ch.path" />
              </span>
              <div>
                <div class="ht-row__title">
                  {{ ch.name }}
                  <span class="ch-dot" :style="{ background: ch.color }" />
                </div>
                <div class="ht-row__sub tnum">{{ ch.remark }} · {{ ch.count }} 笔支出</div>
              </div>
            </div>

            <div class="ht-row__right tnum">
              <div>
                <div class="amt-out ch-amt">-{{ formatMoney(ch.amount) }}</div>
                <div class="ht-row__sub">{{ ch.share.toFixed(1) }}%</div>
              </div>
            </div>
          </li>
        </ul>
      </WalletPanel>
    </div>

    <!-- Row 5: 跨账本通用标签统计 -->
    <WalletPanel
      title="标签统计分析"
      :subtitle="`${periodLabel} · ${tagStats.length} 个通用标签，带标签交易去重后累计 ${formatMoney(tagTotalAmount)}（多标签分别计入）`"
    >
      <template #actions>
        <div class="drill-actions">
          <router-link :to="{ path: '/setting', query: { tab: 'tags' } }" class="tag-manage-link">
            管理标签
          </router-link>
          <div class="ht-seg" role="group" aria-label="选择标签统计收支维度">
            <button type="button" :class="{ 'is-active': tagStatType === 0 }" @click="tagStatType = 0">
              支出
            </button>
            <button type="button" :class="{ 'is-active': tagStatType === 1 }" @click="tagStatType = 1">
              收入
            </button>
          </div>
        </div>
      </template>

      <div v-show="tagStats.length" class="tag-stat-grid">
        <div ref="tagChartEl" class="chart-box chart-box--sm" />

        <ul class="ht-list tag-stat-list">
          <li v-for="item in tagStats" :key="item.name" class="tag-stat-row">
            <div class="tag-stat-row__left">
              <span class="tag-stat-badge" :style="{ background: item.color + '18', color: item.color }">
                <span class="cat-dot" :style="{ background: item.color }" />
                #{{ item.name }}
              </span>
              <span class="tag-stat-count tnum">{{ item.count }} 笔</span>
            </div>

            <div class="tag-stat-row__right tnum">
              <strong :class="tagStatType === 0 ? 'amt-out' : 'amt-in'">
                {{ tagStatType === 0 ? "-" : "+" }}{{ formatMoney(item.amount) }}
              </strong>
              <span class="cat-share">{{ item.share.toFixed(1) }}%</span>
            </div>
          </li>
        </ul>
      </div>
      <div v-if="!tagStats.length" class="day-empty">
        <span>所选账本在 {{ periodLabel }} 暂无带标签的{{ tagStatType === 0 ? "支出" : "收入" }}记录</span>
        <button type="button" class="quick-scope-btn is-active" @click="ledger.openRecordModal()">
          记一笔并打标签
        </button>
      </div>
    </WalletPanel>
  </WalletPage>
</template>

<style scoped lang="scss">
.stat-time-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.period-stepper {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border-radius: 10px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
}

.stepper-btn {
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--ht-ink-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }
}

.period-text {
  padding: 0 8px;
  font-size: 12.5px;
  font-weight: 650;
  color: var(--ht-ink);
  white-space: nowrap;
}

.day-picker-wrap {
  position: relative;
}

.day-trigger {
  height: 26px;
  padding: 0 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--ht-ink);
  font-size: 12.5px;
  font-weight: 650;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;

  &:hover,
  &.is-open {
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
  }
}

.today-chip {
  padding: 1px 5px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-accent);
  color: #ffffff;
  font-size: 10px;
  font-weight: 650;
}

.day-popover {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  width: 264px;
  padding: 12px;
  border-radius: 14px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  box-shadow: var(--ht-shadow-float);
  z-index: 40;
}

.dp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.dp-nav {
  width: 25px;
  height: 25px;
  border-radius: 7px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }
}

.dp-title {
  font-size: 13px;
  font-weight: 650;
  color: var(--ht-ink);
}

.dp-weekdays,
.dp-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 3px;
}

.dp-weekdays {
  margin-bottom: 4px;
  text-align: center;
  font-size: 11px;
  font-weight: 600;
  color: var(--ht-ink-muted);
}

.dp-cell {
  height: 30px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--ht-ink);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;

  &:hover {
    background: var(--ht-surface-subtle);
  }

  &.is-outside {
    color: #c7c9cf;
  }

  &.is-today {
    background: var(--ht-accent-soft);
    border-color: var(--ht-accent-border);
    color: var(--ht-accent);
    font-weight: 700;
  }

  &.is-selected {
    background: var(--ht-ink);
    border-color: var(--ht-ink);
    color: #ffffff;
    font-weight: 700;
  }
}

.dp-footer {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--ht-line);
}

.dp-quick {
  height: 26px;
  border-radius: 7px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    color: var(--ht-ink);
  }

  &--today {
    background: var(--ht-accent-soft);
    border-color: var(--ht-accent-border);
    color: var(--ht-accent);
  }
}

.day-book-pill,
.day-cat-pill {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 11px;
  font-weight: 500;
}

.day-tx-amt {
  font-size: 14.5px;
  font-weight: 700;
  white-space: nowrap;
}

.amt-tr { color: var(--ht-money-transfer); }
.amt-rp { color: var(--ht-money-repay); }

.day-empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 4px;
  font-size: 13px;
  color: var(--ht-ink-muted);
}

.picker-pop-enter-active,
.picker-pop-leave-active {
  transition: opacity 0.14s ease, transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
}

.tag-manage-link {
  height: 28px;
  padding: 0 10px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 11.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  text-decoration: none;

  &:hover {
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
  }
}

.tag-stat-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 18px;
  align-items: center;
}

.tag-stat-list {
  max-height: 215px;
  overflow-y: auto;
}

.tag-stat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 4px;
}

.tag-stat-row__left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.tag-stat-badge {
  height: 24px;
  padding: 0 9px;
  border-radius: var(--ht-radius-pill);
  font-size: 12px;
  font-weight: 650;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.tag-stat-count {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.tag-stat-row__right {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  flex: none;
  font-size: 13px;
}

.picker-pop-enter-from,
.picker-pop-leave-to {
  opacity: 0;
  transform: translateY(4px) scale(0.98);
}

.book-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 16px;
  border-radius: var(--ht-radius-xl);
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  box-shadow: var(--ht-shadow-card);
}

.book-filter-bar__head {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.book-filter-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 650;
  color: var(--ht-ink);
}

.book-filter-count {
  padding: 2px 7px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  font-size: 11px;
  font-weight: 600;
  color: var(--ht-ink-secondary);
}

.book-filter-pills {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex: 1;
}

.book-check-pill {
  height: 32px;
  padding: 0 11px 0 9px;
  border-radius: 10px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 12.5px;
  font-weight: 550;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;

  &:hover {
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
  }

  &.is-checked {
    background: var(--ht-accent-soft);
    border-color: var(--ht-accent-border);
    color: var(--ht-ink);

    .book-check-box {
      background: var(--ht-accent);
      border-color: var(--ht-accent);
      color: #ffffff;
    }

    .book-check-name {
      color: var(--ht-accent);
      font-weight: 650;
    }
  }
}

.book-check-box {
  width: 16px;
  height: 16px;
  border-radius: 5px;
  border: 1px solid var(--ht-line-strong);
  background: var(--ht-surface);
  display: grid;
  place-items: center;
  flex: none;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.book-check-curr {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ht-ink-muted);
}

.book-filter-quick {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.quick-scope-btn {
  height: 28px;
  padding: 0 10px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;

  &:hover {
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
  }

  &.is-active {
    background: var(--ht-ink);
    border-color: var(--ht-ink);
    color: #ffffff;
  }
}

.book-compare-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
  padding-top: 14px;
  border-top: 1px solid var(--ht-line);
}

.book-compare-card {
  padding: 11px 13px;
  border-radius: 12px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.book-compare-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.book-compare-card__name {
  font-size: 12.5px;
  font-weight: 650;
  color: var(--ht-ink);
}

.book-compare-card__share {
  font-size: 11px;
  color: var(--ht-ink-muted);
}

.book-compare-card__nums {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;
}

.book-compare-bar {
  height: 4px;
  border-radius: var(--ht-radius-pill);
  background: rgba(20, 21, 24, 0.08);
  overflow: hidden;

  span {
    display: block;
    height: 100%;
    border-radius: var(--ht-radius-pill);
    background: var(--ht-money-expense);
  }
}

.stat-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
}

.stat-hero__label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--ht-ink-secondary);
  margin-bottom: 6px;
}

.save-pill {
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-money-income-bg);
  color: #218f6a;
  font-size: 11.5px;
  font-weight: 650;
}

.stat-hero__val {
  display: flex;
  align-items: baseline;
  line-height: 1;
  letter-spacing: -0.03em;

  .sym {
    font-size: 20px;
    font-weight: 600;
    color: var(--ht-ink-muted);
    margin-right: 4px;
  }

  .int {
    font-size: clamp(30px, 3vw, 40px);
    font-weight: 700;
    color: var(--ht-ink);
  }

  .dec {
    font-size: 20px;
    font-weight: 600;
    color: var(--ht-ink-muted);
  }
}

.stat-hero__ratio {
  min-width: 220px;
  max-width: 300px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-bottom: 4px;
}

.ratio-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--ht-ink-secondary);

  span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;

  &--income { background: var(--ht-money-income); }
  &--expense { background: var(--ht-money-expense); }
}

.ratio-bar {
  height: 6px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  display: flex;
  gap: 2px;
  overflow: hidden;

  &__in {
    background: var(--ht-money-income);
    border-radius: var(--ht-radius-pill);
  }

  &__out {
    background: var(--ht-money-expense);
    border-radius: var(--ht-radius-pill);
  }
}

.stat-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  align-items: stretch;
}

.chart-box {
  width: 100%;
  height: 245px;

  &--tall {
    height: 265px;
  }

  &--sm {
    height: 215px;
  }
}

.drill-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.back-btn {
  height: 28px;
  padding: 0 10px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-accent-border);
  background: var(--ht-accent-soft);
  color: var(--ht-accent);
  font-size: 11.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  cursor: pointer;

  &:hover {
    background: #fde2dc;
  }
}

.drill-layout {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr);
  align-items: center;
  gap: 16px;
  flex: 1;
}

.donut-wrap {
  position: relative;
  width: 160px;
  height: 160px;
  margin: 0 auto;
}

.donut-canvas {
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
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.donut-center__val {
  font-size: 14.5px;
  font-weight: 700;
  margin-top: 2px;
}

.drill-list {
  max-height: 248px;
  overflow-y: auto;
}

.drill-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 6px;
  border-radius: 8px;
  font-size: 13px;
  transition: background 0.14s ease;

  &.is-clickable {
    cursor: pointer;

    &:hover {
      background: var(--ht-surface-subtle);

      .sub-count-chip {
        color: var(--ht-accent);
      }
    }
  }
}

.drill-row__left {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.cat-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: none;
}

.drill-row__name {
  font-weight: 600;
  color: var(--ht-ink);
  white-space: nowrap;
}

.sub-count-chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 6px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-muted);
  font-size: 10.5px;
  font-weight: 500;
}

.drill-row__right {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  flex: none;
}

.amt-out { color: var(--ht-money-expense); }
.amt-in { color: var(--ht-money-income); }

.cat-share {
  min-width: 40px;
  text-align: right;
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.channel-bar {
  display: flex;
  gap: 3px;
  height: 7px;
  border-radius: var(--ht-radius-pill);
  overflow: hidden;
  background: var(--ht-surface-subtle);
}

.ch-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-left: 5px;
  vertical-align: middle;
}

.ch-amt {
  font-size: 14.5px;
  font-weight: 700;
}

@media (max-width: 1040px) {
  .stat-grid-2,
  .tag-stat-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.cmp-chip {
  display: inline-flex;
  align-items: center;
  margin-right: 6px;
  padding: 1px 6px;
  border-radius: var(--ht-radius-pill);
  font-size: 11px;
  font-weight: 600;

  &--good {
    background: var(--ht-money-income-bg);
    color: var(--ht-money-income-ink);
  }

  &--warn {
    background: var(--ht-money-expense-bg);
    color: var(--ht-money-expense);
  }
}

@media (max-width: 580px) {
  .drill-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .chart-box {
    height: 205px;

    &--tall { height: 235px; }
  }
}
</style>
