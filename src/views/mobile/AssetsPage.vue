<template>
  <div class="m-assets">
    <section class="m-card m-networth" aria-label="资产概览">
      <div class="m-networth__head">
        <span class="m-networth__label">净资产</span>
        <span
          v-if="compare.hasBaseline && compare.percent !== null"
          class="m-chip tnum"
          :class="{ 'is-down': compare.percent < 0 }"
        >
          {{ compare.percent >= 0 ? "+" : "" }}{{ compare.percent }}% {{ compareLabel }}
        </span>
      </div>
      <strong class="m-networth__val tnum">{{ ledger.formatCurrency(ledger.netWorth) }}</strong>

      <div class="m-networth__grid">
        <div class="m-networth__cell">
          <span class="m-networth__cell-label">
            <i class="m-dot m-dot--asset" aria-hidden="true" />
            总资产
          </span>
          <strong class="tnum">{{ ledger.formatCurrency(ledger.totalAssets) }}</strong>
        </div>
        <div class="m-networth__cell">
          <span class="m-networth__cell-label">
            <i class="m-dot m-dot--debt" aria-hidden="true" />
            负债
          </span>
          <strong class="tnum">{{ ledger.formatCurrency(ledger.creditDebt) }}</strong>
        </div>
      </div>

      <div class="m-ratio" aria-hidden="true">
        <span class="m-ratio__asset" :style="{ width: assetRatio + '%' }" />
        <span class="m-ratio__debt" :style="{ width: debtRatio + '%' }" />
      </div>
    </section>

    <section v-for="group in groups" :key="group.category" class="m-card" :aria-label="group.category">
      <div class="m-group__head">
        <h2>{{ group.category }}</h2>
        <span class="tnum">{{ ledger.formatCurrency(group.total) }}</span>
      </div>

      <ul class="m-account-list">
        <li v-for="item in group.items" :key="item.id" class="m-account">
          <span class="m-account__icon">
            <AccountIcon :icon="item.path" />
          </span>
          <span class="m-account__info">
            <span class="m-account__name">{{ item.name }}</span>
            <span class="m-account__sub">
              {{ item.type }}<template v-if="item.remark"> · {{ item.remark }}</template>
            </span>
            <span v-if="item.creditLimit" class="m-account__sub tnum">
              额度 {{ ledger.formatCurrency(item.creditLimit, item.currency) }} · 可用
              {{ ledger.formatCurrency(item.available ?? 0, item.currency) }}
            </span>
          </span>
          <span class="m-account__right">
            <strong class="tnum">{{ ledger.formatCurrency(item.balance, item.currency) }}</strong>
            <span v-if="item.currency !== ledger.baseCurrency" class="m-account__origin tnum">
              折合 {{ ledger.formatCurrency(item.baseBalance) }}
            </span>
          </span>
        </li>
      </ul>
    </section>

    <router-link to="/credit-card" class="m-card m-manage">
      <span>账户管理</span>
      <Right theme="outline" size="15" :stroke-width="3.2" aria-hidden="true" />
    </router-link>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Right } from "@icon-park/vue-next";
import AccountIcon from "@/components/wallet/AccountIcon.vue";
import { useLedgerStore, type AccountCategory, type CurrencyCode } from "@/store/ledger";

interface AccountRow {
  id: string;
  category: AccountCategory;
  name: string;
  remark: string;
  path: string;
  type: string;
  currency: CurrencyCode;
  balance: number;
  baseBalance: number;
  creditLimit?: number;
  available?: number;
}

const ledger = useLedgerStore();

const groupOrder: AccountCategory[] = ["资金账户", "信用账户", "充值账户", "理财账户", "应收应付"];

const rows = computed<AccountRow[]>(() => [
  ...ledger.accounts.map((acc) => {
    const converted = ledger.convertAmount(acc.balance, acc.currency, ledger.baseCurrency);
    return {
      id: acc.id,
      category: acc.category,
      name: acc.name,
      remark: acc.remark,
      path: acc.path,
      type: acc.type,
      currency: acc.currency,
      balance: acc.balance,
      baseBalance: Number.isFinite(converted) ? converted : 0,
    };
  }),
  ...ledger.debtAccounts.map((debt) => {
    const converted = ledger.convertAmount(debt.balance, debt.currency, ledger.baseCurrency);
    return {
      id: debt.id,
      category: debt.category,
      name: debt.name,
      remark: debt.remark,
      path: debt.path,
      type: debt.type || (debt.category === "信用账户" ? "信用负债" : "借入"),
      currency: debt.currency,
      balance: debt.balance,
      baseBalance: Number.isFinite(converted) ? converted : 0,
      creditLimit: debt.creditLimit,
      available: debt.creditLimit
        ? Math.max(0, Number((debt.creditLimit - Math.max(0, debt.balance)).toFixed(2)))
        : undefined,
    };
  }),
]);

const groups = computed(() =>
  groupOrder
    .map((category) => {
      const items = rows.value.filter((row) => row.category === category);
      const total = Number(items.reduce((sum, row) => sum + row.baseBalance, 0).toFixed(2));
      return { category, items, total };
    })
    .filter((group) => group.items.length > 0)
);

const compare = computed(() => ledger.activePeriodComparison.netWorth);
const compareLabel = computed(() => ledger.activePeriodComparison.compareLabel);

const assetRatio = computed(() => {
  const sum = ledger.totalAssets + ledger.creditDebt;
  return sum > 0 ? (ledger.totalAssets / sum) * 100 : 100;
});

const debtRatio = computed(() => Math.max(0, 100 - assetRatio.value));
</script>

<style scoped lang="scss">
.m-assets {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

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

.m-networth__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.m-networth__label {
  font-size: 12.5px;
  color: var(--ht-ink-secondary);
}

.m-networth__val {
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.1;
  color: var(--ht-ink);
  overflow-wrap: anywhere;
}

.m-chip {
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-money-income-bg);
  color: var(--ht-money-income-ink);
  font-size: 11.5px;
  font-weight: 600;

  &.is-down {
    background: var(--ht-money-expense-bg);
    color: var(--ht-money-expense);
  }
}

.m-networth__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--ht-line);
}

.m-networth__cell {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;

  strong {
    font-size: 15px;
    font-weight: 700;
    color: var(--ht-ink);
  }
}

.m-networth__cell-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--ht-ink-secondary);
}

.m-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;

  &--asset {
    background: var(--ht-money-income);
  }

  &--debt {
    background: var(--ht-money-expense);
  }
}

.m-ratio {
  display: flex;
  height: 6px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--ht-surface-subtle);
}

.m-ratio__asset {
  background: var(--ht-money-income);
}

.m-ratio__debt {
  background: var(--ht-money-expense);
}

.m-group__head {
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
    font-size: 12.5px;
    color: var(--ht-ink-muted);
  }
}

.m-account-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.m-account {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 10px 0;

  & + & {
    border-top: 1px solid var(--ht-line);
  }
}

.m-account__icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  display: grid;
  place-items: center;
  overflow: hidden;

  :deep(img),
  :deep(svg) {
    width: 22px;
    height: 22px;
  }
}

.m-account__info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.m-account__name {
  font-size: 14px;
  font-weight: 600;
  color: var(--ht-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-account__sub {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-account__right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;

  strong {
    font-size: 14.5px;
    font-weight: 700;
    color: var(--ht-ink);
  }
}

.m-account__origin {
  font-size: 10.5px;
  color: var(--ht-ink-muted);
  white-space: nowrap;
}

.m-manage {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  color: var(--ht-ink);
  font-size: 14px;
  font-weight: 600;
}
</style>
