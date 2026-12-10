<template>
  <button
    v-if="reminders.length"
    type="button"
    class="m-reminder"
    :class="{ 'is-paid': current.paid }"
    :aria-label="`${current.bank}，${current.paid ? '已处理' : current.urgencyText}，点击记还款`"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerCancel"
    @click="onClick"
  >
    <span class="m-reminder__icon">
      <AccountIcon :icon="current.icon" />
    </span>

    <span class="m-reminder__info">
      <span class="m-reminder__title">
        <span class="m-reminder__bank">{{ current.bank }}</span>
        <span
          class="m-reminder__chip"
          :class="{ 'is-urgent': current.urgent && !current.paid, 'is-done': current.paid }"
        >
          {{ current.paid ? "已处理" : current.urgencyText }}
        </span>
      </span>
      <span class="m-reminder__sub tnum">{{ current.statementLabel }} · {{ current.dueLabel }}</span>
    </span>

    <span class="m-reminder__right">
      <strong class="m-reminder__amount tnum">
        {{ ledger.formatCurrency(current.amount, current.currency || ledger.baseCurrency) }}
      </strong>
      <span class="m-reminder__count tnum">{{ index + 1 }} / {{ reminders.length }}</span>
    </span>

    <Right theme="outline" size="14" :stroke-width="3.2" class="m-reminder__arrow" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Right } from "@icon-park/vue-next";
import AccountIcon from "@/components/wallet/AccountIcon.vue";
import { useLedgerStore, type LedgerReminder } from "@/store/ledger";

const SWIPE_THRESHOLD = 40;
const TAP_TOLERANCE = 8;

const ledger = useLedgerStore();

const reminders = computed(() => ledger.currentReminders);
const index = ref(0);
const offset = ref(0);
const dragging = ref(false);
let startX = 0;
let moved = 0;

const current = computed<LedgerReminder>(() => reminders.value[index.value] ?? reminders.value[0]);

watch(
  () => reminders.value.length,
  (length) => {
    if (index.value > length - 1) index.value = Math.max(0, length - 1);
  }
);

function onPointerDown(event: PointerEvent) {
  startX = event.clientX;
  moved = 0;
  offset.value = 0;
  dragging.value = true;
}

function onPointerMove(event: PointerEvent) {
  if (!dragging.value) return;
  const delta = event.clientX - startX;
  moved = Math.max(moved, Math.abs(delta));
  offset.value = delta;
}

function onPointerUp() {
  if (!dragging.value) return;
  dragging.value = false;
  const delta = offset.value;
  offset.value = 0;
  if (delta <= -SWIPE_THRESHOLD && index.value < reminders.value.length - 1) {
    index.value += 1;
  } else if (delta >= SWIPE_THRESHOLD && index.value > 0) {
    index.value -= 1;
  }
}

function onPointerCancel() {
  dragging.value = false;
  offset.value = 0;
  moved = 0;
}

function onClick() {
  if (moved > TAP_TOLERANCE) {
    moved = 0;
    return;
  }
  moved = 0;
  openReminder();
}

/** 点击直接打开还款 / 入账窗口，金额默认填入本次全部金额，账户由用户选择 */
function openReminder() {
  const item = current.value;
  if (item.creditAccount) {
    ledger.openRecordModal({
      type: 3,
      debtAccount: item.creditAccount,
      amount: item.amount,
      currency: item.currency,
      date: ledger.today,
    });
    return;
  }
  if (item.ruleId) {
    const date = item.dueLabel < ledger.today ? item.dueLabel : ledger.today;
    ledger.openRuleOccurrence(item.ruleId, item.occurrenceMonth, date);
    return;
  }
  const debt = ledger.debtAccounts.find((account) => account.name === item.bank);
  if (debt) {
    ledger.openRecordModal({
      type: 3,
      debtAccount: debt.name,
      amount: item.amount,
      currency: item.currency,
      date: ledger.today,
    });
    return;
  }
  ledger.openRecordModal({
    type: 0,
    name: item.bank,
    amount: item.amount,
    currency: item.currency,
    date: ledger.today,
  });
}
</script>

<style scoped lang="scss">
.m-reminder {
  width: 100%;
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) auto 14px;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--ht-line);
  border-radius: var(--ht-radius-xl);
  background: var(--ht-surface);
  box-shadow: var(--ht-shadow-card);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  touch-action: pan-y;
  user-select: none;

  &.is-paid {
    opacity: 0.62;
  }
}

.m-reminder__icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--ht-money-repay-bg);
  display: grid;
  place-items: center;
  overflow: hidden;

  :deep(img),
  :deep(svg) {
    width: 22px;
    height: 22px;
  }
}

.m-reminder__info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.m-reminder__title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.m-reminder__bank {
  font-size: 14px;
  font-weight: 600;
  color: var(--ht-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-reminder__chip {
  flex: none;
  padding: 1px 7px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 11px;
  font-weight: 600;

  &.is-urgent {
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
  }

  &.is-done {
    background: var(--ht-money-income-bg);
    color: var(--ht-money-income-ink);
  }
}

.m-reminder__sub {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-reminder__right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
}

.m-reminder__amount {
  font-size: 15px;
  font-weight: 700;
  color: var(--ht-money-repay);
  white-space: nowrap;
}

.m-reminder__count {
  font-size: 11px;
  color: var(--ht-ink-muted);
}

.m-reminder__arrow {
  color: var(--ht-ink-muted);
}
</style>
