<template>
  <div class="ledger-home">
    <!-- 顶部上下文与极速记账条 -->
    <header class="context-bar">
      <div class="context-bar__left">
        <span class="live-indicator" aria-hidden="true" />
        <span class="context-title">{{ ledger.currentBook }} · {{ ledger.activePeriodLabel }}</span>
        <span class="context-divider" aria-hidden="true" />
        <span class="context-stat">
          结余率 <strong class="tnum">{{ ledger.activeSavingsRate }}%</strong>
        </span>
      </div>

      <div class="context-bar__quick" aria-label="快捷模板记账">
        <span class="quick-label">快捷记账</span>
        <button
          v-for="tpl in ledger.templates.slice(0, 4)"
          :key="tpl.id"
          type="button"
          class="quick-pill"
          @click="quickOpen(tpl)"
        >
          <span>+ {{ tpl.label }}</span>
          <span class="quick-pill__amt tnum">
            {{ tpl.type === 1 ? "+" : tpl.type === 0 ? "-" : "" }}{{ ledger.formatCurrency(tpl.amount, ledger.getAccountCurrency(tpl.account)) }}
          </span>
        </button>
        <router-link
          v-if="!ledger.templates.length"
          to="/setting?tab=templates"
          class="quick-pill quick-pill--empty"
        >
          + 配置常用模板
        </router-link>
      </div>
    </header>

    <!-- 双栏主工作区：左侧总览与分析图表 ｜ 右侧收支日历与近期账单 -->
    <div class="workspace-grid">
      <div class="workspace-grid__primary">
        <section class="overview-card" aria-label="财务总览">
          <Overview />
        </section>

        <MonthlyExpensesView />

        <div class="analytics-subgrid">
          <MonthlyStatisticsView />
          <BillingReminderView />
        </div>
      </div>

      <aside class="workspace-grid__ledger">
        <div class="ledger-dock">
          <ExpenseCalendarView />
          <div class="ledger-dock__rule" />
          <BillingRecordView />
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import Overview from "@/views/main/components/Overview.vue";
import MonthlyExpensesView from "@/views/main/components/MonthlyExpenses.vue";
import MonthlyStatisticsView from "@/views/main/components/MonthlyStatistics.vue";
import BillingReminderView from "@/views/main/components/BillingReminder.vue";
import ExpenseCalendarView from "@/views/main/components/ExpenseCalendar.vue";
import BillingRecordView from "@/views/main/components/BillingRecord.vue";
import { useLedgerStore, type QuickTemplate } from "@/store/ledger";

const ledger = useLedgerStore();

function quickOpen(tpl: QuickTemplate) {
  ledger.openRecordModal({
    category: tpl.category,
    subCategory: tpl.subCategory || "",
    name: tpl.name,
    amount: tpl.amount,
    account: tpl.account,
    toAccount: tpl.toAccount,
    debtAccount: tpl.debtAccount,
    type: tpl.type,
    icon: tpl.icon,
    book: tpl.book,
    reimbursable: tpl.reimbursable,
    excludeFromReports: tpl.excludeFromReports,
    remark: tpl.remark || (tpl.subCategory ? `${tpl.account} · ${tpl.subCategory}` : tpl.account),
  });
}
</script>

<style scoped lang="scss">
.ledger-home {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.context-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 2px;
}

.context-bar__left {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--ht-ink-secondary);
}

.live-indicator {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ht-money-income);
  box-shadow: 0 0 0 3px rgba(108, 223, 183, 0.25);
}

.context-title {
  font-weight: 600;
  color: var(--ht-ink);
}

.context-divider {
  width: 1px;
  height: 12px;
  background: var(--ht-line-strong);
}

.context-stat strong {
  color: var(--ht-ink);
}

.context-bar__quick {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.quick-label {
  font-size: 12px;
  color: var(--ht-ink-muted);
  margin-right: 2px;
}

.quick-pill {
  height: 28px;
  padding: 0 10px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, transform 0.12s ease;

  &:hover {
    border-color: var(--ht-accent-border);
    color: var(--ht-accent);
    transform: translateY(-1px);
  }
}

.quick-pill__amt {
  color: var(--ht-money-expense);
  font-weight: 700;
}

.workspace-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(350px, 1fr);
  gap: 18px;
  align-items: start;
}

.workspace-grid__primary {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}

.overview-card {
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  border-radius: var(--ht-radius-xl);
  box-shadow: var(--ht-shadow-card);
  padding: 24px 28px;
}

.analytics-subgrid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 18px;
  align-items: stretch;
}

.workspace-grid__ledger {
  min-width: 0;
  position: sticky;
  top: 84px;
}

.ledger-dock {
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  border-radius: var(--ht-radius-xl);
  box-shadow: var(--ht-shadow-card);
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.ledger-dock__rule {
  height: 1px;
  background: var(--ht-line);
}

@media (max-width: 1120px) {
  .workspace-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .workspace-grid__ledger {
    position: static;
  }
}

@media (max-width: 760px) {
  .overview-card,
  .ledger-dock {
    padding: 18px;
  }

  .analytics-subgrid {
    grid-template-columns: minmax(0, 1fr);
  }

  .context-bar__quick {
    display: none;
  }
}
</style>
