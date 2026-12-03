<template>
  <div class="assets-panel">
    <div class="assets-head">
      <div>
        <h2>我的资产</h2>
        <span class="assets-sub tnum">
          {{ ledger.accounts.length }} 个账户 · 共 {{ ledger.formatCurrency(ledger.totalAssets, ledger.baseCurrency) }}
        </span>
      </div>
      <router-link to="/credit-card" class="assets-link">
        <span>管理</span>
        <Right theme="outline" size="13" :stroke-width="3.2" />
      </router-link>
    </div>

    <ul class="accounts-list">
      <li v-for="item in accountRows" :key="item.id">
        <router-link to="/credit-card" class="account-row">
          <span class="account-row__icon">
            <AccountIcon class="account-svg" :icon="item.path" />
          </span>

          <div class="account-row__meta">
            <div class="account-row__title">
              <span class="account-row__name">{{ item.name }}</span>
              <span class="account-row__share tnum">{{ item.share }}%</span>
            </div>
            <div class="account-row__remark">{{ item.remark }}</div>
            <div class="account-row__track" aria-hidden="true">
              <span :style="{ width: item.share + '%' }" />
            </div>
          </div>

          <div class="account-row__balance tnum">{{ ledger.formatCurrency(item.balance, item.currency) }}</div>
        </router-link>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import AccountIcon from "@/components/wallet/AccountIcon.vue";
import { computed } from "vue";
import { Right } from "@icon-park/vue-next";
import { useLedgerStore } from "@/store/ledger";

const ledger = useLedgerStore();

const accountRows = computed(() => {
  const total = ledger.totalAssets || 1;
  return ledger.accounts.map((acc) => {
    const baseBalance = ledger.convertAmount(acc.balance, acc.currency, ledger.baseCurrency);
    return {
      ...acc,
      share: Math.round((baseBalance / total) * 100),
    };
  });
});
</script>

<style scoped lang="scss">
.assets-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  height: 100%;
}

.assets-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;

  h2 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    color: var(--ht-ink);
  }
}

.assets-sub {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: var(--ht-ink-muted);
}

.assets-link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px 9px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  font-size: 12px;
  font-weight: 500;
  color: var(--ht-ink-secondary);
  transition: border-color 0.15s ease, color 0.15s ease;

  &:hover {
    border-color: var(--ht-accent-border);
    color: var(--ht-accent);
  }
}

.accounts-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.accounts-list > li + li {
  border-top: 1px solid var(--ht-line);
}

.account-row {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 11px 6px;
  border-radius: 10px;
  transition: background 0.15s ease;

  &:hover {
    background: var(--ht-surface-subtle);
  }
}

.account-row__icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  display: grid;
  place-items: center;
  flex: none;
}

.account-svg {
  width: 21px;
  height: 21px;
}

.account-row__meta {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.account-row__title {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.account-row__name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ht-ink);
}

.account-row__share {
  font-size: 11px;
  color: var(--ht-ink-muted);
}

.account-row__remark {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.account-row__track {
  margin-top: 2px;
  height: 3px;
  width: 100%;
  max-width: 110px;
  border-radius: 999px;
  background: var(--ht-surface-hover);
  overflow: hidden;

  span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--ht-ink);
    opacity: 0.72;
  }
}

.account-row__balance {
  font-size: 15px;
  font-weight: 700;
  color: var(--ht-ink);
  white-space: nowrap;
}
</style>
