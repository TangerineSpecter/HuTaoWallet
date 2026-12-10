<template>
  <div class="m-more">
    <section class="m-card" aria-label="全部功能">
      <ul class="m-entry-list">
        <li v-for="entry in entries" :key="entry.path">
          <router-link :to="entry.path" class="m-entry">
            <span class="m-entry__icon">
              <component :is="entry.icon" theme="outline" size="18" :stroke-width="3.2" aria-hidden="true" />
            </span>
            <span class="m-entry__info">
              <span class="m-entry__title">{{ entry.title }}</span>
              <span v-if="entry.sub" class="m-entry__sub tnum">{{ entry.sub }}</span>
            </span>
            <span v-if="entry.badge" class="m-entry__badge tnum">{{ entry.badge }}</span>
            <Right theme="outline" size="14" :stroke-width="3.2" class="m-entry__arrow" aria-hidden="true" />
          </router-link>
        </li>
      </ul>
    </section>

    <p class="m-more__status tnum">
      {{ isMockMode ? "本地演示模式（Mock）" : "SQLite 本地持久化" }} · v{{ appVersion }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, type Component } from "vue";
import { BankCard, Bill, Finance, Info, Right, SettingTwo, Time, ViewList } from "@icon-park/vue-next";
import { useLedgerStore } from "@/store/ledger";
import { isMockMode } from "@/mock";
import { useSystemUpdate } from "@/composables/useSystemUpdate";
import pkg from "../../../package.json";

interface EntryItem {
  title: string;
  path: string;
  icon: Component;
  sub?: string;
  badge?: string;
}

const ledger = useLedgerStore();
const appVersion = pkg.version;
const { hasUpdate, fetchStatus: fetchSystemUpdate } = useSystemUpdate();

const activeRuleCount = computed(() => ledger.periodicRules.filter((rule) => rule.active).length);
const accountCount = computed(() => ledger.accounts.length + ledger.debtAccounts.length);

const entries = computed<EntryItem[]>(() => [
  {
    title: "预算",
    path: "/budget",
    icon: Finance,
    sub: ledger.monthlyBudget > 0 ? `剩余 ${ledger.formatCurrency(ledger.remainingBudget)}` : "未设置月度预算",
  },
  {
    title: "周期账单",
    path: "/period",
    icon: Time,
    badge: `${activeRuleCount.value} 项`,
  },
  {
    title: "报销管理",
    path: "/records?view=reimburse",
    icon: Bill,
    badge: ledger.pendingReimbursements.length ? `${ledger.pendingReimbursements.length} 待报` : "已结清",
  },
  {
    title: "全量流水",
    path: "/records",
    icon: ViewList,
    badge: `${ledger.transactions.length} 笔`,
  },
  {
    title: "账户管理",
    path: "/credit-card",
    icon: BankCard,
    sub: `${accountCount.value} 个账户`,
  },
  {
    title: "设置",
    path: "/setting",
    icon: SettingTwo,
  },
  {
    title: "关于",
    path: "/about",
    icon: Info,
    sub: `v${appVersion}`,
    badge: hasUpdate.value ? "有新版" : "",
  },
]);

onMounted(() => {
  if (!isMockMode) void fetchSystemUpdate();
});
</script>

<style scoped lang="scss">
.m-more {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.m-card {
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  border-radius: var(--ht-radius-xl);
  box-shadow: var(--ht-shadow-card);
  padding: 6px 12px;
}

.m-entry-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;

  > li + li {
    border-top: 1px solid var(--ht-line);
  }
}

.m-entry {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 10px;
  padding: 12px 2px;
  color: var(--ht-ink);
}

.m-entry__icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  display: grid;
  place-items: center;
}

.m-entry__info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.m-entry__title {
  font-size: 14.5px;
  font-weight: 600;
  color: var(--ht-ink);
}

.m-entry__sub {
  font-size: 12px;
  color: var(--ht-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-entry__badge {
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.m-entry__arrow {
  color: var(--ht-ink-muted);
}

.m-more__status {
  margin: 0;
  padding: 4px 2px;
  text-align: center;
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}
</style>
