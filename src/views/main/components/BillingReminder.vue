<template>
  <section class="panel" aria-label="账单提醒">
    <div class="panel__head">
      <div class="head-title">
        <h2>待还提醒</h2>
        <span class="pending-pill tnum">{{ pendingCount }} 笔</span>
      </div>
      <router-link to="/period" class="head-link">
        <span>周期</span>
        <Right theme="outline" size="13" :stroke-width="3.2" />
      </router-link>
    </div>

    <ul class="reminder-list">
      <li
        v-for="item in ledger.reminders"
        :key="item.id"
        class="reminder-row"
        :class="{ 'is-paid': item.paid, 'is-urgent': item.urgent && !item.paid }"
      >
        <div class="reminder-row__top">
          <span class="bank-badge">
            <svg class="bank-svg" aria-hidden="true">
              <use :xlink:href="item.icon" />
            </svg>
          </span>

          <div class="reminder-row__info">
            <div class="bank-title">
              <span>{{ item.bank }}</span>
              <span
                class="due-chip"
                :class="{
                  'due-chip--urgent': item.urgent && !item.paid,
                  'due-chip--done': item.paid,
                }"
              >
                {{ item.paid ? "已还款" : item.urgencyText }}
              </span>
            </div>
            <div class="bank-sub">{{ item.statementLabel }} · {{ item.dueLabel }}</div>
          </div>
        </div>

        <div class="reminder-row__bottom">
          <span class="repay-amount tnum">{{ formatMoney(item.amount) }}</span>
          <button
            type="button"
            class="ack-btn"
            :class="{ 'is-done': item.paid }"
            @click="ledger.toggleReminderPaid(item.id)"
          >
            <Check v-if="item.paid" theme="outline" size="12" :stroke-width="3.8" />
            <span>{{ item.paid ? "已完成" : "标为已还" }}</span>
          </button>
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Right, Check } from "@icon-park/vue-next";
import { useLedgerStore } from "@/store/ledger";
import { utils } from "@/utils/utils";

const ledger = useLedgerStore();
const { formatMoney } = utils;

const pendingCount = computed(
  () => ledger.reminders.filter((item) => !item.paid).length
);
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

.pending-pill {
  font-size: 11px;
  font-weight: 650;
  padding: 2px 7px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-accent-soft);
  color: var(--ht-accent);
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

.reminder-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.reminder-list > li + li {
  border-top: 1px solid var(--ht-line);
}

.reminder-row {
  position: relative;
  padding: 13px 0 13px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: opacity 0.16s ease;

  &:first-child {
    padding-top: 4px;
  }

  &:last-child {
    padding-bottom: 4px;
  }

  &::before {
    content: "";
    position: absolute;
    left: 0;
    top: 14px;
    bottom: 14px;
    width: 3px;
    border-radius: 999px;
    background: var(--ht-line-strong);
  }

  &.is-urgent::before {
    background: var(--ht-accent);
  }

  &.is-paid {
    opacity: 0.58;

    .repay-amount {
      color: var(--ht-ink-secondary);
    }

    &::before {
      background: var(--ht-money-income);
    }
  }
}

.reminder-row__top {
  display: flex;
  align-items: center;
  gap: 10px;
}

.bank-badge {
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 9px;
  background: var(--ht-money-repay-bg);
  display: grid;
  place-items: center;
}

.bank-svg {
  width: 19px;
  height: 19px;
}

.reminder-row__info {
  flex: 1;
  min-width: 0;
}

.bank-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ht-ink);
}

.bank-sub {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
  margin-top: 2px;
}

.due-chip {
  flex: none;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);

  &--urgent {
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
  }

  &--done {
    background: var(--ht-money-income-bg);
    color: #218f6a;
  }
}

.reminder-row__bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-left: 42px;
}

.repay-amount {
  font-size: 16px;
  font-weight: 700;
  color: var(--ht-money-expense);
}

.ack-btn {
  height: 26px;
  padding: 0 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;

  &:hover {
    border-color: var(--ht-ink);
    color: var(--ht-ink);
  }

  &.is-done {
    border-color: transparent;
    background: var(--ht-money-income-bg);
    color: #218f6a;
  }
}
</style>
