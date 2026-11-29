<template>
  <section class="calendar-module" aria-label="收支日历">
    <div class="cal-head">
      <div class="cal-head__left">
        <h2>收支日历</h2>
        <button
          v-if="!isCurrentMonth || ledger.selectedDate"
          type="button"
          class="today-btn"
          @click="resetToToday"
        >
          回到本月
        </button>
      </div>

      <div class="cal-nav">
        <button type="button" class="cal-nav__btn" aria-label="上个月" @click="shiftMonth(-1)">
          <Left theme="outline" size="13" :stroke-width="3.2" />
        </button>
        <span class="cal-nav__label tnum">{{ viewYear }} 年 {{ viewMonth }} 月</span>
        <button type="button" class="cal-nav__btn" aria-label="下个月" @click="shiftMonth(1)">
          <Right theme="outline" size="13" :stroke-width="3.2" />
        </button>
      </div>
    </div>

    <div class="cal-weekdays" aria-hidden="true">
      <span v-for="w in weekdays" :key="w">{{ w }}</span>
    </div>

    <div class="cal-grid" role="grid" aria-label="当月收支日期网格">
      <button
        v-for="cell in calendarCells"
        :key="cell.dateStr"
        type="button"
        class="cal-cell tnum"
        :class="{
          'is-outside': !cell.inMonth,
          'is-today': cell.isToday,
          'is-selected': ledger.selectedDate === cell.dateStr,
        }"
        :aria-label="cell.dateStr"
        :aria-pressed="ledger.selectedDate === cell.dateStr"
        @click="selectDay(cell.dateStr, cell.inMonth)"
      >
        <span class="cal-cell__num">{{ cell.day }}</span>
        <span class="cal-cell__dots" aria-hidden="true">
          <i v-if="cell.hasExpense" class="dot dot--expense" />
          <i v-if="cell.hasIncome" class="dot dot--income" />
        </span>
      </button>
    </div>

    <div class="cal-legend">
      <span class="legend-item">
        <i class="dot dot--expense" /> 支出
      </span>
      <span class="legend-item">
        <i class="dot dot--income" /> 收入
      </span>
      <span class="legend-tip">点击日期筛选当日流水</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { Left, Right } from "@icon-park/vue-next";
import { useLedgerStore } from "@/store/ledger";

const ledger = useLedgerStore();

const TODAY_STR = "2026-11-29";
const viewYear = ref(2026);
const viewMonth = ref(11);
const weekdays = ["一", "二", "三", "四", "五", "六", "日"];

const isCurrentMonth = computed(
  () => viewYear.value === 2026 && viewMonth.value === 11
);

const activityByDate = computed(() => {
  const map = new Map<string, { expense: boolean; income: boolean }>();
  for (const tx of ledger.transactions) {
    const entry = map.get(tx.date) || { expense: false, income: false };
    if (tx.type === 0 || tx.type === 3) entry.expense = true;
    if (tx.type === 1) entry.income = true;
    map.set(tx.date, entry);
  }
  return map;
});

function formatDate(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const calendarCells = computed(() => {
  const year = viewYear.value;
  const month = viewMonth.value;
  const firstDay = new Date(year, month - 1, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const prevMonthDays = new Date(year, month - 1, 0).getDate();

  const cells: Array<{
    dateStr: string;
    day: number;
    inMonth: boolean;
    isToday: boolean;
    hasExpense: boolean;
    hasIncome: boolean;
  }> = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const prevDate = new Date(year, month - 2, d);
    const dateStr = formatDate(
      prevDate.getFullYear(),
      prevDate.getMonth() + 1,
      d
    );
    const act = activityByDate.value.get(dateStr);
    cells.push({
      dateStr,
      day: d,
      inMonth: false,
      isToday: dateStr === TODAY_STR,
      hasExpense: Boolean(act?.expense),
      hasIncome: Boolean(act?.income),
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = formatDate(year, month, d);
    const act = activityByDate.value.get(dateStr);
    cells.push({
      dateStr,
      day: d,
      inMonth: true,
      isToday: dateStr === TODAY_STR,
      hasExpense: Boolean(act?.expense),
      hasIncome: Boolean(act?.income),
    });
  }

  const remaining = (7 - (cells.length % 7)) % 7;
  for (let d = 1; d <= remaining; d++) {
    const nextDate = new Date(year, month, d);
    const dateStr = formatDate(
      nextDate.getFullYear(),
      nextDate.getMonth() + 1,
      d
    );
    const act = activityByDate.value.get(dateStr);
    cells.push({
      dateStr,
      day: d,
      inMonth: false,
      isToday: dateStr === TODAY_STR,
      hasExpense: Boolean(act?.expense),
      hasIncome: Boolean(act?.income),
    });
  }

  return cells;
});

function shiftMonth(delta: number) {
  const next = new Date(viewYear.value, viewMonth.value - 1 + delta, 1);
  viewYear.value = next.getFullYear();
  viewMonth.value = next.getMonth() + 1;
}

function resetToToday() {
  viewYear.value = 2026;
  viewMonth.value = 11;
  ledger.selectedDate = null;
}

function selectDay(dateStr: string, inMonth: boolean) {
  if (!inMonth) {
    const [y, m] = dateStr.split("-").map(Number);
    viewYear.value = y;
    viewMonth.value = m;
  }
  ledger.toggleSelectedDate(dateStr);
}
</script>

<style scoped lang="scss">
.calendar-module {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.cal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cal-head__left {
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

.today-btn {
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-accent-border);
  background: var(--ht-accent-soft);
  color: var(--ht-accent);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: #fde2dc;
  }
}

.cal-nav {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.cal-nav__btn {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  border-radius: 7px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  cursor: pointer;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }
}

.cal-nav__label {
  font-size: 12.5px;
  font-weight: 650;
  color: var(--ht-ink);
  min-width: 82px;
  text-align: center;
}

.cal-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 11px;
  font-weight: 500;
  color: var(--ht-ink-muted);
}

.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.cal-cell {
  height: 35px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--ht-ink);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  cursor: pointer;
  padding: 0;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;

  &:hover {
    background: var(--ht-surface-subtle);
  }

  &.is-outside {
    color: #c7c9cf;
  }

  &.is-today {
    border-color: var(--ht-accent-border);
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
    font-weight: 700;
  }

  &.is-selected {
    background: var(--ht-ink);
    border-color: var(--ht-ink);
    color: #ffffff;
    font-weight: 700;

    .dot--expense {
      background: #ff9c97;
    }

    .dot--income {
      background: #6cdfb7;
    }
  }
}

.cal-cell__num {
  font-size: 12.5px;
  line-height: 1;
}

.cal-cell__dots {
  display: flex;
  align-items: center;
  gap: 3px;
  height: 5px;
}

.dot {
  display: inline-block;
  width: 4.5px;
  height: 4.5px;
  border-radius: 50%;

  &--expense {
    background: var(--ht-money-expense);
  }

  &--income {
    background: var(--ht-money-income);
  }
}

.cal-legend {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 11px;
  color: var(--ht-ink-muted);
  padding-top: 2px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.legend-tip {
  margin-left: auto;
}
</style>
