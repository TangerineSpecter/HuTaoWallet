<template>
  <section class="record-module" aria-label="近期账单流水">
    <svg class="tx-icon-filters" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <filter id="billing-expense-icon-color" color-interpolation-filters="sRGB">
          <feFlood flood-color="var(--ht-money-expense)" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <filter id="billing-income-icon-color" color-interpolation-filters="sRGB">
          <feFlood flood-color="var(--ht-money-income)" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
    </svg>
    <div class="record-head">
      <h2>
        近期账单
        <router-link class="all-records" to="/records">全量流水</router-link>
        <router-link class="all-records" :class="{ 'all-records--reimb': ledger.pendingReimbursements.length > 0 }" to="/records?view=reimburse">
          报销<span v-if="ledger.pendingReimbursements.length" class="tnum">({{ ledger.pendingReimbursements.length }})</span>
        </router-link>
      </h2>
      <div class="mini-filter" role="group" aria-label="筛选账单类型">
        <button
          v-for="tab in filterTabs"
          :key="tab.value"
          type="button"
          :class="{ 'is-active': activeFilter === tab.value }"
          @click="activeFilter = tab.value"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>

    <!-- 当前激活的日期、月份或搜索筛选条件提示 -->
    <div v-if="ledger.selectedDate || ledger.selectedYearMonth || ledger.searchQuery || ledger.activePeriodPrefix !== ledger.currentMonth" class="active-filters">
      <span v-if="!ledger.selectedDate && ledger.selectedYearMonth" class="filter-chip tnum">
        月份：{{ ledger.selectedYearMonth }}
        <button type="button" aria-label="恢复全年" @click="ledger.selectedYearMonth = null">
          <Close theme="outline" size="11" :stroke-width="3.5" />
        </button>
      </span>
      <span v-else-if="!ledger.selectedDate && ledger.activePeriodPrefix !== ledger.currentMonth" class="filter-chip tnum">
        周期：{{ ledger.activePeriodLabel }}
      </span>
      <span v-if="ledger.selectedDate" class="filter-chip tnum">
        日期：{{ ledger.selectedDate }}
        <button type="button" aria-label="取消日期筛选" @click="ledger.selectedDate = null">
          <Close theme="outline" size="11" :stroke-width="3.5" />
        </button>
      </span>
      <span v-if="ledger.searchQuery" class="filter-chip">
        搜索：{{ ledger.searchQuery }}
        <button type="button" aria-label="清除搜索词" @click="ledger.searchQuery = ''">
          <Close theme="outline" size="11" :stroke-width="3.5" />
        </button>
      </span>
    </div>

    <div v-if="groupedRecords.length" class="record-feed">
      <div v-for="group in groupedRecords" :key="group.date" class="day-group">
        <div class="day-group__head">
          <span class="day-group__date">{{ group.label }}</span>
          <span class="day-group__summary tnum">
            <span v-if="group.income > 0" class="sum-in">收 {{ formatCompact(group.income) }}</span>
            <span v-if="group.expense > 0" class="sum-out">支 {{ formatCompact(group.expense) }}</span>
          </span>
        </div>

        <ul class="tx-list">
          <li v-for="tx in group.items" :key="tx.id" class="tx-row">
            <span class="tx-icon" :class="iconToneClass(tx.type)">
              <CategoryIcon :icon="tx.icon" :tone="iconToneName(tx.type)" :size="18" />
            </span>

            <div class="tx-info">
              <div class="tx-name-row">
                <span class="tx-name" :title="tx.name">{{ tx.name }}</span>
              </div>
              <div
                v-if="tx.subCategory || (tx.type === 0 && (tx.reimbursable || ledger.getRefundedAmount(tx) > 0)) || (tx.type === 1 && (tx.reimbursementOf || tx.refundOf)) || tx.excludeFromReports || tx.tags?.length"
                class="tx-meta-badges"
              >
                <span v-if="tx.subCategory" class="tx-sub-tag">{{ tx.category }} · {{ tx.subCategory }}</span>
                <span
                  v-if="tx.type === 0 && tx.reimbursable"
                  class="tx-status-badge"
                  :class="`tx-status-badge--${ledger.getReimbursementStatus(tx)}`"
                >
                  {{
                    ledger.getReimbursementStatus(tx) === "completed"
                      ? "已报销"
                      : ledger.getReimbursementStatus(tx) === "partial"
                        ? "部分报销"
                        : "待报销"
                  }}
                </span>
                <span
                  v-if="tx.type === 0 && ledger.getRefundedAmount(tx) > 0"
                  class="tx-status-badge tx-status-badge--refund"
                >
                  {{
                    ledger.getRefundedAmount(tx) + 0.005 >= tx.amount
                      ? "已全额退款"
                      : `已退 ${ledger.formatCurrency(ledger.getRefundedAmount(tx), tx.currency || "CNY")}`
                  }}
                </span>
                <span v-if="tx.type === 1 && tx.reimbursementOf" class="tx-status-badge tx-status-badge--income-link">报销入账</span>
                <span v-if="tx.type === 1 && tx.refundOf" class="tx-status-badge tx-status-badge--income-link">退款入账</span>
                <span v-if="tx.excludeFromReports" class="tx-status-badge tx-status-badge--muted">不计收支</span>
                <span v-for="tName in (tx.tags || []).slice(0, 2)" :key="tName" class="tx-tag-chip">
                  #{{ tName }}
                </span>
              </div>
              <div class="tx-remark">{{ tx.remark }}</div>
            </div>

            <div class="tx-amount-col">
              <div class="tx-amount tnum" :class="amountToneClass(tx.type)">
                {{ amountPrefix(tx.type) }}{{ ledger.formatCurrency(displayAmount(tx).amount, displayAmount(tx).currency) }}
              </div>
              <div
                v-if="tx.transferExchange"
                class="tx-origin-currency tnum"
              >
                到账 <span class="transfer-credit-amount">{{ ledger.formatCurrency(ledger.transferReceivedAmount(tx) ?? NaN, tx.transferExchange.toCurrency) }}</span>
              </div>
              <div
                v-else-if="tx.originalCurrency && tx.originalAmount && tx.originalCurrency !== ledger.baseCurrency"
                class="tx-origin-currency tnum"
              >
                原币 {{ tx.originalAmount.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) }} {{ tx.originalCurrency }}
              </div>
              <div
                v-if="(tx.type === 0 || tx.type === 1) && tx.currency && tx.currency !== ledger.baseCurrency"
                class="tx-origin-currency tnum"
              >
                <template v-if="ledger.hasMissingRate(tx)">折合汇率缺失</template>
                <template v-else>折合 {{ ledger.formatCurrency(ledger.reportAmount(tx), ledger.baseCurrency) }}</template>
              </div>
            </div>
            <div class="tx-actions">
              <button
                v-if="tx.type === 0 && !tx.balanceAdjustment"
                type="button"
                class="tx-action-refund"
                :aria-label="`退款 ${tx.name}`"
                @click="refunding = tx"
              >
                退款
              </button>
              <button type="button" :aria-label="`编辑 ${tx.name}`" @click="ledger.openTransactionEdit(tx)">编辑</button>
              <button type="button" :aria-label="`删除 ${tx.name}`" @click="requestDelete(tx)">删除</button>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <div v-else class="empty-feed">
      <p>当前条件下暂无账单记录</p>
      <button type="button" class="empty-cta" @click="ledger.openRecordModal()">
        立即记一笔
      </button>
    </div>
    <RefundDialog :transaction="refunding" @dismiss="refunding = null" />
    <WalletDialog v-if="deleting" title="删除流水" @dismiss="deleting = null">
      <div class="wallet-fields">
        <p class="wallet-dialog-note">删除「{{ deleting.name }}」并撤回此笔流水的账户余额变动？</p>
        <p v-if="!deleting.balanceEffects" class="wallet-dialog-note">旧流水未参与账户余额计算，删除不会改动余额。</p>
        <p v-if="deleteError" class="wallet-dialog-error" role="alert">{{ deleteError }}</p>
        <div class="wallet-dialog-actions">
          <button class="ht-btn" type="button" @click="deleting = null">取消</button>
          <button class="ht-btn wallet-primary" type="button" @click="confirmDelete">删除流水</button>
        </div>
      </div>
    </WalletDialog>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { Close } from "@icon-park/vue-next";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import RefundDialog from "@/components/wallet/RefundDialog.vue";
import CategoryIcon from "@/components/wallet/CategoryIcon.vue";
import { useLedgerStore, type LedgerTransaction, type RecordType } from "@/store/ledger";

const ledger = useLedgerStore();
const deleting = ref<LedgerTransaction | null>(null);
const refunding = ref<LedgerTransaction | null>(null);
const deleteError = ref("");

function requestDelete(tx: LedgerTransaction) {
  deleteError.value = "";
  deleting.value = tx;
}

function confirmDelete() {
  if (!deleting.value) return;
  if (ledger.deleteTransaction(deleting.value.id)) deleting.value = null;
  else deleteError.value = "无法撤回该流水的余额变动，请核对账户及汇率。";
}

type FilterValue = "all" | "0" | "1" | "2" | "3";
const activeFilter = ref<FilterValue>("all");

const filterTabs: { label: string; value: FilterValue }[] = [
  { label: "全部", value: "all" },
  { label: "支出", value: "0" },
  { label: "收入", value: "1" },
  { label: "转账", value: "2" },
  { label: "还款", value: "3" },
];

const weekNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function formatDateLabel(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const w = weekNames[dt.getDay()];
  return `${m}月${d}日 · ${w}`;
}

function formatCompact(val: number) {
  return ledger.formatCurrency(val);
}

const filteredTransactions = computed(() => {
  const q = ledger.searchQuery.trim().toLowerCase();
  const periodPrefix = ledger.activePeriodPrefix;
  return ledger.transactions.filter((tx) => {
    if (tx.balanceAdjustment === "balance-only") return false;
    if ((tx.book || "默认账本") !== ledger.currentBook) return false;
    if (ledger.selectedDate) {
      if (tx.date !== ledger.selectedDate) return false;
    } else if (periodPrefix && !tx.date.startsWith(periodPrefix)) {
      return false;
    }
    if (activeFilter.value !== "all" && String(tx.type) !== activeFilter.value) return false;
    if (q) {
      const hay = `${tx.name} ${tx.category} ${tx.subCategory || ""} ${tx.remark} ${tx.account} ${tx.amount}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
});

const groupedRecords = computed(() => {
  const map = new Map<
    string,
    { date: string; label: string; income: number; expense: number; items: LedgerTransaction[] }
  >();
  for (const tx of filteredTransactions.value) {
    let bucket = map.get(tx.date);
    if (!bucket) {
      bucket = {
        date: tx.date,
        label: formatDateLabel(tx.date),
        income: 0,
        expense: 0,
        items: [],
      };
      map.set(tx.date, bucket);
    }
    bucket.items.push(tx);
    if (tx.type === 1 && !tx.excludeFromReports) bucket.income += ledger.reportAmount(tx);
    if (tx.type === 0 && !tx.excludeFromReports) bucket.expense += ledger.reportAmount(tx);
  }
  return Array.from(map.values()).sort((a, b) => (a.date < b.date ? 1 : -1));
});

// 严格保留原有四类数字颜色与图标底色：0支出(#E8807B) 1收入(#6CDFB7) 2转账(#6D59FE) 3还款(#4CA4FF)
function iconToneClass(type: RecordType) {
  if (type === 0) return "tx-icon--expense";
  if (type === 1) return "tx-icon--income";
  if (type === 2) return "tx-icon--transfer";
  return "tx-icon--repay";
}

function iconToneName(type: RecordType): "expense" | "income" | "transfer" | "repay" {
  if (type === 0) return "expense";
  if (type === 1) return "income";
  if (type === 2) return "transfer";
  return "repay";
}

function amountToneClass(type: RecordType) {
  if (type === 0) return "tx-amount--expense";
  if (type === 1) return "tx-amount--income";
  if (type === 2) return "tx-amount--transfer";
  return "tx-amount--repay";
}

function amountPrefix(type: RecordType) {
  if (type === 0) return "-";
  if (type === 1) return "+";
  return "";
}

function displayAmount(tx: LedgerTransaction) {
  if ((tx.type === 2 || tx.type === 3) && tx.originalAmount != null && tx.originalCurrency) {
    return { amount: tx.originalAmount, currency: tx.originalCurrency };
  }
  return { amount: tx.amount, currency: tx.currency || "CNY" };
}
</script>

<style scoped lang="scss">
.all-records { font-size: 12px; margin-inline-start: 4px; color: var(--ht-ink-secondary); white-space: nowrap; }
.tx-actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
  flex-wrap: wrap;
}

.tx-actions button {
  padding: 4px 5px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ht-ink-secondary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.tx-actions button:hover, .tx-actions button:focus-visible {
  background: var(--ht-surface-subtle);
  color: var(--ht-ink);
}

@media (max-width: 540px) {
  .tx-row > .tx-actions { grid-column: 2 / -1; }
  .tx-list .tx-row { grid-template-columns: 36px minmax(0, 1fr) auto; }
}

.record-module {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.record-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;

  h2 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    color: var(--ht-ink);
  }
}

.mini-filter {
  display: inline-flex;
  padding: 2px;
  border-radius: 8px;
  background: var(--ht-surface-subtle);
  gap: 1px;

  button {
    height: 24px;
    padding: 0 7px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--ht-ink-secondary);
    font-size: 11.5px;
    font-weight: 500;
    cursor: pointer;

    &.is-active {
      background: var(--ht-surface);
      color: var(--ht-ink);
      font-weight: 650;
      box-shadow: var(--ht-shadow-xs);
    }
  }
}

.active-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-accent-soft);
  color: var(--ht-accent);
  font-size: 11.5px;
  font-weight: 500;

  button {
    border: 0;
    padding: 0;
    background: transparent;
    color: inherit;
    display: inline-flex;
    cursor: pointer;
  }
}

.record-feed {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-height: 465px;
  overflow-y: auto;
  padding-right: 4px;
}

.day-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.day-group__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 2px 5px;
  border-bottom: 1px solid var(--ht-line);
  font-size: 11.5px;
}

.day-group__date {
  font-weight: 600;
  color: var(--ht-ink-secondary);
}

.day-group__summary {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 11.5px;
  font-weight: 600;
}

.sum-in {
  color: var(--ht-money-income);
}

.sum-out {
  color: var(--ht-money-expense);
}

.tx-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.tx-list > li + li {
  border-top: 1px solid rgba(20, 21, 24, 0.045);
}

.tx-row {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 10px;
  padding: 9px 4px;
  border-radius: 10px;
  transition: background 0.14s ease;

  &:hover {
    background: var(--ht-surface-subtle);
  }
}

.tx-icon-filters {
  position: absolute;
}

.tx-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  flex: none;

  &--expense {
    background: var(--ht-money-expense-bg);

    .tx-svg { filter: url(#billing-expense-icon-color); }
  }

  &--income {
    background: var(--ht-money-income-bg);

    .tx-svg { filter: url(#billing-income-icon-color); }
  }

  &--transfer {
    background: var(--ht-money-transfer-bg);
  }

  &--repay {
    background: var(--ht-money-repay-bg);
  }
}

.tx-svg {
  width: 20px;
  height: 20px;
}

.tx-info {
  min-width: 0;
  overflow: hidden;
}

.tx-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.tx-meta-badges {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 3px;
}

.tx-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ht-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tx-sub-tag {
  flex: none;
  font-size: 10.5px;
  font-weight: 500;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
}

.tx-tag-chip {
  flex: none;
  font-size: 10px;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(109, 89, 254, 0.08);
  color: var(--ht-money-transfer);
}

.tx-remark {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 1px;
}

.tx-amount-col {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
}

.tx-origin-currency {
  font-size: 10.5px;
  color: var(--ht-ink-muted);
  white-space: nowrap;
}

.transfer-credit-amount {
  color: var(--ht-money-transfer);
}

.tx-amount {
  font-size: 14.5px;
  font-weight: 700;
  white-space: nowrap;

  &--expense {
    color: var(--ht-money-expense); // #E8807B
  }

  &--income {
    color: var(--ht-money-income); // #6CDFB7
  }

  &--transfer {
    color: var(--ht-money-transfer); // #6D59FE
  }

  &--repay {
    color: var(--ht-money-repay); // #4CA4FF
  }
}

.empty-feed {
  padding: 26px 16px;
  text-align: center;
  border: 1px dashed var(--ht-line-strong);
  border-radius: 12px;
  background: var(--ht-surface-subtle);

  p {
    margin: 0 0 12px;
    font-size: 13px;
    color: var(--ht-ink-muted);
  }
}

.empty-cta {
  height: 32px;
  padding: 0 14px;
  border-radius: 8px;
  border: 0;
  background: var(--ht-accent);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: var(--ht-accent-hover);
  }
}

.all-records--reimb {
  color: var(--ht-accent);
  font-weight: 600;
}

.tx-status-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: var(--ht-radius-pill);
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;

  &--pending {
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
  }

  &--partial {
    background: var(--ht-money-repay-bg);
    color: #216dc0;
  }

  &--completed,
  &--income-link {
    background: var(--ht-money-income-bg);
    color: var(--ht-money-income-ink);
  }

  &--refund {
    background: var(--ht-money-transfer-bg);
    color: var(--ht-money-transfer);
  }

  &--muted {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink-muted);
  }
}

.tx-action-refund {
  color: var(--ht-money-income-ink) !important;
}
</style>
