<template>
  <section class="tx-module" aria-label="流水明细">
    <div v-if="groups.length" class="tx-feed">
      <div v-for="group in groups" :key="group.date" class="day-group">
        <div class="day-group__head">
          <span class="day-group__date">{{ group.label }}</span>
          <span class="day-group__summary tnum">
            <span v-if="group.income > 0" class="sum-in">收 {{ ledger.formatCurrency(group.income) }}</span>
            <span v-if="group.expense > 0" class="sum-out">支 {{ ledger.formatCurrency(group.expense) }}</span>
          </span>
        </div>

        <ul class="tx-list">
          <li v-for="tx in group.items" :key="tx.id">
            <button type="button" class="tx-row" @click="activeTx = tx">
              <span class="tx-icon" :class="iconToneClass(tx.type)">
                <CategoryIcon :icon="tx.icon" :tone="iconToneName(tx.type)" :size="18" />
              </span>

              <span class="tx-info">
                <span class="tx-name">{{ tx.name }}</span>
                <span class="tx-meta">
                  <span v-if="tx.subCategory" class="tx-sub-tag">{{ tx.category }} · {{ tx.subCategory }}</span>
                  <span v-else class="tx-sub-tag">{{ tx.category }}</span>
                  <span
                    v-if="tx.type === 0 && tx.reimbursable"
                    class="tx-badge"
                    :class="`tx-badge--${ledger.getReimbursementStatus(tx)}`"
                  >
                    {{
                      ledger.getReimbursementStatus(tx) === "completed"
                        ? "已报销"
                        : ledger.getReimbursementStatus(tx) === "partial"
                          ? "部分报销"
                          : "待报销"
                    }}
                  </span>
                  <span v-if="tx.type === 0 && ledger.getRefundedAmount(tx) > 0" class="tx-badge tx-badge--refund">
                    已退 {{ ledger.formatCurrency(ledger.getRefundedAmount(tx), tx.currency || "CNY") }}
                  </span>
                  <span v-if="tx.excludeFromReports" class="tx-badge tx-badge--muted">不计收支</span>
                </span>
                <span v-if="tx.remark" class="tx-remark">{{ tx.remark }}</span>
              </span>

              <span class="tx-amount-col">
                <span class="tx-amount tnum" :class="amountToneClass(tx.type)">
                  {{ amountPrefix(tx.type) }}{{ ledger.formatCurrency(displayAmount(tx).amount, displayAmount(tx).currency) }}
                </span>
                <span
                  v-if="(tx.type === 0 || tx.type === 1) && tx.currency && tx.currency !== ledger.baseCurrency"
                  class="tx-origin tnum"
                >
                  <template v-if="ledger.hasMissingRate(tx)">折合汇率缺失</template>
                  <template v-else>折合 {{ ledger.formatCurrency(ledger.reportAmount(tx), ledger.baseCurrency) }}</template>
                </span>
              </span>
            </button>
          </li>
        </ul>
      </div>
    </div>

    <div v-else class="tx-empty">
      <p>本月暂无流水</p>
      <button type="button" class="ht-btn" @click="ledger.openRecordModal()">记一笔</button>
    </div>

    <MobileSheet :open="Boolean(activeTx)" :title="activeTx?.name" @close="activeTx = null">
      <div class="action-list">
        <button type="button" class="action-item" @click="editActive">
          <Edit theme="outline" size="16" :stroke-width="3.2" aria-hidden="true" />
          <span>编辑</span>
        </button>
        <button
          v-if="activeTx && activeTx.type === 0 && !activeTx.balanceAdjustment"
          type="button"
          class="action-item"
          @click="refundActive"
        >
          <span class="action-item__glyph" aria-hidden="true">¥</span>
          <span>退款</span>
        </button>
        <button type="button" class="action-item action-item--danger" @click="deleteActive">
          <Delete theme="outline" size="16" :stroke-width="3.2" aria-hidden="true" />
          <span>删除</span>
        </button>
      </div>
    </MobileSheet>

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
import { computed, ref, watch } from "vue";
import { Delete, Edit } from "@icon-park/vue-next";
import MobileSheet from "@/components/layout/mobile/MobileSheet.vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import RefundDialog from "@/components/wallet/RefundDialog.vue";
import CategoryIcon from "@/components/wallet/CategoryIcon.vue";
import { useLedgerStore, type LedgerTransaction, type RecordType } from "@/store/ledger";

const props = defineProps<{
  typeFilter: "all" | "0" | "1" | "2" | "3";
}>();

const emit = defineEmits<{ (event: "count", value: number): void }>();

const ledger = useLedgerStore();
const activeTx = ref<LedgerTransaction | null>(null);
const refunding = ref<LedgerTransaction | null>(null);
const deleting = ref<LedgerTransaction | null>(null);
const deleteError = ref("");

const weekNames = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function formatDateLabel(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `${m}月${d}日 · ${weekNames[dt.getDay()]}`;
}

const filtered = computed(() => {
  const prefix = ledger.activePeriodPrefix;
  return ledger.transactions.filter((tx) => {
    if (tx.balanceAdjustment === "balance-only") return false;
    if ((tx.book || "默认账本") !== ledger.currentBook) return false;
    if (prefix && !tx.date.startsWith(prefix)) return false;
    if (props.typeFilter !== "all" && String(tx.type) !== props.typeFilter) return false;
    return true;
  });
});

const groups = computed(() => {
  const map = new Map<
    string,
    { date: string; label: string; income: number; expense: number; items: LedgerTransaction[] }
  >();
  for (const tx of filtered.value) {
    let bucket = map.get(tx.date);
    if (!bucket) {
      bucket = { date: tx.date, label: formatDateLabel(tx.date), income: 0, expense: 0, items: [] };
      map.set(tx.date, bucket);
    }
    bucket.items.push(tx);
    if (tx.type === 1 && !tx.excludeFromReports) bucket.income += ledger.reportAmount(tx);
    if (tx.type === 0 && !tx.excludeFromReports) bucket.expense += ledger.reportAmount(tx);
  }
  return Array.from(map.values()).sort((a, b) => (a.date < b.date ? 1 : -1));
});

watch(
  () => filtered.value.length,
  (value) => emit("count", value),
  { immediate: true }
);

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

function editActive() {
  const tx = activeTx.value;
  activeTx.value = null;
  if (tx) ledger.openTransactionEdit(tx);
}

function refundActive() {
  const tx = activeTx.value;
  activeTx.value = null;
  if (tx) refunding.value = tx;
}

function deleteActive() {
  const tx = activeTx.value;
  activeTx.value = null;
  deleteError.value = "";
  deleting.value = tx;
}

function confirmDelete() {
  if (!deleting.value) return;
  if (ledger.deleteTransaction(deleting.value.id)) {
    deleting.value = null;
    return;
  }
  deleteError.value = "无法撤回该流水的余额变动，请核对账户及汇率。";
}
</script>

<style scoped lang="scss">
.tx-module {
  display: flex;
  flex-direction: column;
}

.tx-feed {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.day-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.day-group__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 2px 6px;
  border-bottom: 1px solid var(--ht-line);
  font-size: 12px;
}

.day-group__date {
  font-weight: 600;
  color: var(--ht-ink-secondary);
}

.day-group__summary {
  display: flex;
  align-items: center;
  gap: 8px;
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

.tx-row {
  width: 100%;
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 10px 2px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:active {
    background: var(--ht-surface-subtle);
  }
}

.tx-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: grid;
  place-items: center;

  &--expense {
    background: var(--ht-money-expense-bg);
  }

  &--income {
    background: var(--ht-money-income-bg);
  }

  &--transfer {
    background: var(--ht-money-transfer-bg);
  }

  &--repay {
    background: var(--ht-money-repay-bg);
  }
}

.tx-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tx-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--ht-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tx-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.tx-sub-tag {
  font-size: 11px;
  color: var(--ht-ink-muted);
}

.tx-badge {
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 10.5px;
  font-weight: 600;
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);

  &--pending {
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
  }

  &--completed {
    background: var(--ht-money-income-bg);
    color: var(--ht-money-income-ink);
  }

  &--refund {
    background: var(--ht-money-repay-bg);
    color: #216dc0;
  }

  &--muted {
    color: var(--ht-ink-muted);
  }
}

.tx-remark {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tx-amount-col {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
}

.tx-amount {
  font-size: 14.5px;
  font-weight: 700;

  &--expense {
    color: var(--ht-money-expense);
  }

  &--income {
    color: var(--ht-money-income);
  }

  &--transfer {
    color: var(--ht-money-transfer);
  }

  &--repay {
    color: var(--ht-money-repay);
  }
}

.tx-origin {
  font-size: 10.5px;
  color: var(--ht-ink-muted);
  white-space: nowrap;
}

.tx-empty {
  padding: 32px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  border: 1px dashed var(--ht-line-strong);
  border-radius: 14px;
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-muted);
  font-size: 13px;

  p {
    margin: 0;
  }
}

.action-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.action-item {
  width: 100%;
  min-height: 46px;
  padding: 8px 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--ht-ink);
  font-size: 14.5px;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  text-align: left;

  &:active {
    background: var(--ht-surface-subtle);
  }

  &--danger {
    color: var(--ht-money-expense);
  }
}

.action-item__glyph {
  width: 16px;
  text-align: center;
  font-weight: 700;
}
</style>
