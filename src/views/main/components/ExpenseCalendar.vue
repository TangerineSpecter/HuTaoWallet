<template>
  <section class="calendar-module" aria-label="收支日历">
    <div class="cal-head">
      <div class="cal-head__left">
        <h2>收支日历</h2>
        <div class="cal-mode-seg" role="tablist" aria-label="切换日历视图">
          <button
            type="button"
            role="tab"
            :aria-selected="ledger.calendarMode === 'month'"
            :class="{ 'is-active': ledger.calendarMode === 'month' }"
            @click="ledger.setCalendarMode('month')"
          >
            月
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="ledger.calendarMode === 'year'"
            :class="{ 'is-active': ledger.calendarMode === 'year' }"
            @click="ledger.setCalendarMode('year')"
          >
            年
          </button>
        </div>
        <button
          v-if="showResetBtn"
          type="button"
          class="today-btn"
          @click="ledger.resetCalendarToToday()"
        >
          {{ ledger.calendarMode === "year" ? "回当年" : "回本月" }}
        </button>
      </div>

      <div class="cal-nav">
        <button
          type="button"
          class="cal-nav__btn"
          :aria-label="ledger.calendarMode === 'year' ? '上一年' : '上个月'"
          @click="ledger.shiftCalendarPeriod(-1)"
        >
          <Left theme="outline" size="13" :stroke-width="3.2" />
        </button>
        <span class="cal-nav__label tnum">
          {{
            ledger.calendarMode === "year"
              ? `${ledger.calendarYear} 年`
              : `${ledger.calendarYear} 年 ${ledger.calendarMonth} 月`
          }}
        </span>
        <button
          type="button"
          class="cal-nav__btn"
          :aria-label="ledger.calendarMode === 'year' ? '下一年' : '下个月'"
          @click="ledger.shiftCalendarPeriod(1)"
        >
          <Right theme="outline" size="13" :stroke-width="3.2" />
        </button>
      </div>
    </div>

    <!-- 月日历（按天网格） -->
    <template v-if="ledger.calendarMode === 'month'">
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
          :aria-label="cell.label"
          :aria-pressed="ledger.selectedDate === cell.dateStr"
          :title="cell.label"
          @click="selectDay(cell.dateStr, cell.inMonth)"
        >
          <span class="cal-cell__num">{{ cell.day }}</span>
          <span
            v-if="cell.expense > 0 || cell.income > 0"
            class="cal-cell__amounts"
            aria-hidden="true"
          >
            <span v-if="cell.expense > 0" class="cal-amount cal-amount--expense">
              <span class="cal-amount__regular">{{ ledger.privacyMode ? "−**" : `−${calendarAmount.format(cell.expense)}` }}</span>
              <span class="cal-amount__compact">{{ ledger.privacyMode ? "−**" : `−${formatCompactAmount(cell.expense)}` }}</span>
            </span>
            <span v-if="cell.income > 0" class="cal-amount cal-amount--income">
              <span class="cal-amount__regular">{{ ledger.privacyMode ? "+**" : `+${calendarAmount.format(cell.income)}` }}</span>
              <span class="cal-amount__compact">{{ ledger.privacyMode ? "+**" : `+${formatCompactAmount(cell.income)}` }}</span>
            </span>
          </span>
        </button>
      </div>
    </template>

    <!-- 年日历（1~12 月全年网格） -->
    <div v-else class="cal-year-grid" role="grid" aria-label="全年各月收支网格">
      <button
        v-for="mCell in yearCells"
        :key="mCell.ym"
        type="button"
        class="cal-month-cell tnum"
        :class="{
          'is-current-month': mCell.isCurrentMonth,
          'is-selected': ledger.selectedYearMonth === mCell.ym,
          'is-empty': mCell.expense === 0 && mCell.income === 0,
        }"
        :aria-label="mCell.label"
        :aria-pressed="ledger.selectedYearMonth === mCell.ym"
        :title="`${mCell.label}（点击筛选该月，双击进入日视图）`"
        @click="ledger.toggleSelectedYearMonth(mCell.ym)"
        @dblclick="enterMonthDetail(mCell.month)"
      >
        <div class="cal-month-cell__head">
          <span class="cal-month-cell__name">{{ mCell.month }}月</span>
          <span v-if="mCell.isCurrentMonth" class="cal-month-cell__tag">本月</span>
        </div>

        <div v-if="mCell.expense > 0 || mCell.income > 0" class="cal-month-cell__nums">
          <span v-if="mCell.expense > 0" class="cal-amount cal-amount--expense">
            {{ ledger.privacyMode ? "−**" : `−${formatCompactAmount(mCell.expense)}` }}
          </span>
          <span v-if="mCell.income > 0" class="cal-amount cal-amount--income">
            {{ ledger.privacyMode ? "+**" : `+${formatCompactAmount(mCell.income)}` }}
          </span>
        </div>
        <span v-else class="cal-month-cell__none">—</span>
      </button>
    </div>

    <div class="cal-legend">
      <span class="legend-item">
        <i class="dot dot--expense" /> 支出
      </span>
      <span class="legend-item">
        <i class="dot dot--income" /> 收入
      </span>
      <span class="legend-tip">
        {{ ledger.calendarMode === "year" ? "单击筛选月份，双击进日视图" : "点击日期筛选当日流水" }}
      </span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { walletToday } from "@/utils/walletDate";
import { computed } from "vue";
import { Left, Right } from "@icon-park/vue-next";
import { useLedgerStore } from "@/store/ledger";

const ledger = useLedgerStore();

const TODAY_STR = walletToday();
const [todayYear, todayMonth] = TODAY_STR.split("-").map(Number);
const baseWeekdays = ["一", "二", "三", "四", "五", "六", "日"];
const weekdays = computed(() =>
  ledger.weekStart === "周一" ? baseWeekdays : ["日", ...baseWeekdays.slice(0, 6)]
);

const calendarAmount = computed(() => new Intl.NumberFormat("zh-CN", {
  style: "currency",
  currency: ledger.baseCurrency,
  notation: "compact",
  maximumFractionDigits: 2,
  useGrouping: false,
}));
const compactCalendarAmount = computed(() => new Intl.NumberFormat("zh-CN", {
  style: "currency",
  currency: ledger.baseCurrency,
  notation: "compact",
  maximumSignificantDigits: 3,
  useGrouping: false,
}));

function formatCompactAmount(amount: number) {
  const text = calendarAmount.value.format(amount);
  return text.length > 5 ? compactCalendarAmount.value.format(amount) : text;
}

const showResetBtn = computed(() => {
  if (ledger.calendarMode === "year") {
    return ledger.calendarYear !== todayYear || Boolean(ledger.selectedYearMonth);
  }
  return ledger.calendarYear !== todayYear || ledger.calendarMonth !== todayMonth || Boolean(ledger.selectedDate);
});

const totalsByDate = computed(() => {
  const totals = new Map<string, { expense: number; income: number }>();
  for (const tx of ledger.currentBookTransactions) {
    if (tx.type !== 0 && tx.type !== 1) continue;
    const entry = totals.get(tx.date) ?? { expense: 0, income: 0 };
    if (tx.type === 0) entry.expense += ledger.reportAmount(tx);
    else entry.income += ledger.reportAmount(tx);
    totals.set(tx.date, entry);
  }
  return totals;
});

const totalsByMonth = computed(() => {
  const totals = new Map<string, { expense: number; income: number }>();
  for (const tx of ledger.currentBookTransactions) {
    if (tx.type !== 0 && tx.type !== 1) continue;
    const ym = tx.date.slice(0, 7);
    const entry = totals.get(ym) ?? { expense: 0, income: 0 };
    if (tx.type === 0) entry.expense += ledger.reportAmount(tx);
    else entry.income += ledger.reportAmount(tx);
    totals.set(ym, entry);
  }
  return totals;
});

function formatDate(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const calendarCells = computed(() => {
  const year = ledger.calendarYear;
  const month = ledger.calendarMonth;
  const firstDay = new Date(year, month - 1, 1);
  const startOffset =
    ledger.weekStart === "周一" ? (firstDay.getDay() + 6) % 7 : firstDay.getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cellCount = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const totals = totalsByDate.value;

  return Array.from({ length: cellCount }, (_, index) => {
    const date = new Date(year, month - 1, 1 - startOffset + index);
    const cellMonth = date.getMonth() + 1;
    const day = date.getDate();
    const dateStr = formatDate(date.getFullYear(), cellMonth, day);
    const { expense = 0, income = 0 } = totals.get(dateStr) ?? {};
    const label = [dateStr];
    if (expense > 0) label.push(`支出 ${ledger.formatCurrency(expense)}`);
    if (income > 0) label.push(`收入 ${ledger.formatCurrency(income)}`);
    return {
      dateStr,
      day,
      inMonth: cellMonth === month,
      isToday: dateStr === TODAY_STR,
      expense,
      income,
      label: label.join("，"),
    };
  });
});

const yearCells = computed(() => {
  const year = ledger.calendarYear;
  const totals = totalsByMonth.value;
  return Array.from({ length: 12 }, (_, idx) => {
    const month = idx + 1;
    const ym = `${year}-${String(month).padStart(2, "0")}`;
    const { expense = 0, income = 0 } = totals.get(ym) ?? {};
    const parts = [`${year}年${month}月`];
    if (expense > 0) parts.push(`支出 ${ledger.formatCurrency(expense)}`);
    if (income > 0) parts.push(`收入 ${ledger.formatCurrency(income)}`);
    if (expense === 0 && income === 0) parts.push("暂无流水");
    return {
      month,
      ym,
      isCurrentMonth: year === todayYear && month === todayMonth,
      expense,
      income,
      label: parts.join("，"),
    };
  });
});

function selectDay(dateStr: string, inMonth: boolean) {
  if (!inMonth) {
    const [y, m] = dateStr.split("-").map(Number);
    ledger.setCalendarMonth(y, m);
  }
  ledger.toggleSelectedDate(dateStr);
}

function enterMonthDetail(month: number) {
  ledger.setCalendarMonth(ledger.calendarYear, month);
  ledger.setCalendarMode("month");
}
</script>

<style scoped lang="scss">
.calendar-module {
  --calendar-expense: var(--ht-money-expense);
  --calendar-income: var(--ht-money-income);

  display: flex;
  flex-direction: column;
  gap: 11px;
}

.cal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.cal-head__left {
  display: flex;
  align-items: center;
  gap: 7px;

  h2 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    color: var(--ht-ink);
  }
}

.cal-mode-seg {
  display: inline-flex;
  padding: 2px;
  border-radius: 7px;
  background: var(--ht-surface-subtle);
  gap: 1px;

  button {
    height: 22px;
    padding: 0 7px;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: var(--ht-ink-secondary);
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.14s ease, color 0.14s ease;

    &.is-active {
      background: var(--ht-surface);
      color: var(--ht-ink);
      font-weight: 650;
      box-shadow: var(--ht-shadow-xs);
    }
  }
}

.today-btn {
  padding: 2px 7px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-accent-border);
  background: var(--ht-accent-soft);
  color: var(--ht-accent);
  font-size: 10.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;

  &:hover {
    background: #fde2dc;
  }
}

.cal-nav {
  display: inline-flex;
  align-items: center;
  gap: 4px;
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
  font-size: 12px;
  font-weight: 650;
  color: var(--ht-ink);
  min-width: 72px;
  text-align: center;
  white-space: nowrap;
}

.cal-weekdays,
.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 2px;

  @media (max-width: 360px) {
    column-gap: 0;
  }
}

.cal-weekdays {
  text-align: center;
  font-size: 11px;
  font-weight: 500;
  color: var(--ht-ink-muted);
}

.cal-grid {
  container-type: inline-size;
}

.cal-cell {
  min-height: 49px;
  min-width: 0;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--ht-ink);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 2px;
  cursor: pointer;
  padding: 4px 0;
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
    --calendar-expense: var(--ht-money-expense);
    --calendar-income: var(--ht-money-income);

    background: var(--ht-ink);
    border-color: var(--ht-ink);
    color: #ffffff;
    font-weight: 700;
  }
}

.cal-cell__num {
  font-size: 12.5px;
  line-height: 1;
}

.cal-cell__amounts {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  font-size: 11px;
  line-height: 12px;
}

/* 年日历 3×4 月份宫格 */
.cal-year-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.cal-month-cell {
  min-height: 68px;
  padding: 8px 9px;
  border-radius: 11px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-start;
  gap: 4px;
  cursor: pointer;
  text-align: left;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease;

  &:hover {
    background: var(--ht-surface-subtle);
    border-color: var(--ht-line-strong);
  }

  &.is-empty {
    opacity: 0.7;
  }

  &.is-current-month {
    border-color: var(--ht-accent-border);
    background: var(--ht-accent-soft);

    .cal-month-cell__name {
      color: var(--ht-accent);
    }
  }

  &.is-selected {
    background: var(--ht-ink);
    border-color: var(--ht-ink);

    .cal-month-cell__name {
      color: #ffffff;
    }

    .cal-month-cell__tag {
      background: rgba(255, 255, 255, 0.18);
      color: #ffffff;
    }

    .cal-month-cell__none {
      color: rgba(255, 255, 255, 0.6);
    }
  }
}

.cal-month-cell__head {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.cal-month-cell__name {
  font-size: 13px;
  font-weight: 650;
  color: var(--ht-ink);
  line-height: 1;
}

.cal-month-cell__tag {
  padding: 1px 5px;
  border-radius: var(--ht-radius-pill);
  background: rgba(225, 76, 46, 0.12);
  color: var(--ht-accent);
  font-size: 9.5px;
  font-weight: 650;
  line-height: 1.2;
}

.cal-month-cell__nums {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 100%;
  font-size: 11px;
  line-height: 13px;
}

.cal-month-cell__none {
  font-size: 12px;
  color: var(--ht-ink-muted);
}

.cal-amount {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;

  &--expense {
    color: var(--calendar-expense);
  }

  &--income {
    color: var(--calendar-income);
  }

  &__compact {
    display: none;
  }
}

@container (max-width: 380px) {
  .cal-amount {
    font-size: 10px;
    font-size: clamp(9.5px, 3.5cqi, 10px);
    letter-spacing: -0.02em;

    &__regular {
      display: none;
    }

    &__compact {
      display: inline;
    }
  }
}

.dot {
  display: inline-block;
  width: 4.5px;
  height: 4.5px;
  border-radius: 50%;

  &--expense {
    background: var(--calendar-expense);
  }

  &--income {
    background: var(--calendar-income);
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
