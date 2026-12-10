<template>
  <div class="period-bar">
    <button type="button" class="period-bar__book" @click="openBookSheet">
      <BookOpen theme="outline" size="15" :stroke-width="3.2" aria-hidden="true" />
      <span class="period-bar__book-name">{{ ledger.currentBook }}</span>
      <Down theme="outline" size="12" :stroke-width="3.4" aria-hidden="true" />
    </button>

    <div class="period-bar__month">
      <button
        type="button"
        class="period-bar__nav"
        aria-label="上个月"
        @click="ledger.shiftCalendarPeriod(-1)"
      >
        <Left theme="outline" size="14" :stroke-width="3.4" aria-hidden="true" />
      </button>
      <button type="button" class="period-bar__label tnum" @click="openMonthSheet">
        {{ ledger.activePeriodLabel }}
      </button>
      <button
        type="button"
        class="period-bar__nav"
        aria-label="下个月"
        @click="ledger.shiftCalendarPeriod(1)"
      >
        <Right theme="outline" size="14" :stroke-width="3.4" aria-hidden="true" />
      </button>
    </div>

    <button
      v-if="!isCurrentMonth"
      type="button"
      class="period-bar__today"
      @click="ledger.resetCalendarToToday()"
    >
      回本月
    </button>

    <MobileSheet :open="bookSheetOpen" title="选择账本" @close="bookSheetOpen = false">
      <ul class="sheet-list">
        <li v-for="book in ledger.books" :key="book">
          <button
            type="button"
            class="sheet-item"
            :class="{ 'is-selected': ledger.currentBook === book }"
            @click="selectBook(book)"
          >
            <span>{{ book }}</span>
            <Check
              v-if="ledger.currentBook === book"
              theme="outline"
              size="15"
              :stroke-width="3.5"
              aria-hidden="true"
            />
          </button>
        </li>
      </ul>
    </MobileSheet>

    <MobileSheet :open="monthSheetOpen" title="选择月份" @close="monthSheetOpen = false">
      <div class="month-picker">
        <div class="month-picker__head">
          <button type="button" aria-label="上一年" @click="pickerYear -= 1">
            <Left theme="outline" size="14" :stroke-width="3.4" aria-hidden="true" />
          </button>
          <span class="tnum">{{ pickerYear }} 年</span>
          <button type="button" aria-label="下一年" @click="pickerYear += 1">
            <Right theme="outline" size="14" :stroke-width="3.4" aria-hidden="true" />
          </button>
        </div>
        <div class="month-picker__grid">
          <button
            v-for="month in 12"
            :key="month"
            type="button"
            class="month-cell tnum"
            :class="{ 'is-selected': isSelectedMonth(month) }"
            @click="pickMonth(month)"
          >
            {{ month }} 月
          </button>
        </div>
      </div>
    </MobileSheet>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { BookOpen, Check, Down, Left, Right } from "@icon-park/vue-next";
import MobileSheet from "@/components/layout/mobile/MobileSheet.vue";
import { useLedgerStore } from "@/store/ledger";

const ledger = useLedgerStore();

const bookSheetOpen = ref(false);
const monthSheetOpen = ref(false);
const pickerYear = ref(ledger.calendarYear);

const isCurrentMonth = computed(() => ledger.activeMonthPrefix === ledger.currentMonth);

function openBookSheet() {
  bookSheetOpen.value = true;
}

function openMonthSheet() {
  pickerYear.value = ledger.calendarYear;
  monthSheetOpen.value = true;
}

function selectBook(book: string) {
  ledger.currentBook = book;
  bookSheetOpen.value = false;
}

function isSelectedMonth(month: number) {
  return ledger.calendarYear === pickerYear.value && ledger.calendarMonth === month;
}

function pickMonth(month: number) {
  ledger.setCalendarMonth(pickerYear.value, month);
  monthSheetOpen.value = false;
}

onMounted(() => {
  ledger.setCalendarMode("month");
  ledger.selectedDate = null;
  ledger.selectedYearMonth = null;
});
</script>

<style scoped lang="scss">
.period-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.period-bar__book {
  height: 34px;
  max-width: 42%;
  padding: 0 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--ht-line);
  border-radius: 10px;
  background: var(--ht-surface);
  color: var(--ht-ink);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.period-bar__book-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.period-bar__month {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--ht-line);
  border-radius: 10px;
  background: var(--ht-surface);
}

.period-bar__nav {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ht-ink-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;

  &:active {
    background: var(--ht-surface-hover);
  }
}

.period-bar__label {
  height: 30px;
  padding: 0 6px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ht-ink);
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
  white-space: nowrap;
}

.period-bar__today {
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--ht-accent-border);
  border-radius: var(--ht-radius-pill);
  background: var(--ht-accent-soft);
  color: var(--ht-accent);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.sheet-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sheet-item {
  width: 100%;
  min-height: 44px;
  padding: 8px 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--ht-ink);
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  cursor: pointer;
  text-align: left;

  &.is-selected {
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
    font-weight: 650;
  }
}

.month-picker__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 14px;
  font-weight: 650;
  color: var(--ht-ink);

  button {
    width: 34px;
    height: 34px;
    border: 0;
    border-radius: 9px;
    background: var(--ht-surface-subtle);
    color: var(--ht-ink-secondary);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
}

.month-picker__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.month-cell {
  height: 40px;
  border: 1px solid var(--ht-line);
  border-radius: 10px;
  background: var(--ht-surface);
  color: var(--ht-ink);
  font-size: 13px;
  cursor: pointer;

  &.is-selected {
    border-color: transparent;
    background: var(--ht-accent);
    color: #ffffff;
    font-weight: 650;
  }
}
</style>
