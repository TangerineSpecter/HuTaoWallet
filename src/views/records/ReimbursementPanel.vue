<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import WalletChoice from "@/components/wallet/WalletChoice.vue";
import WalletDateField from "@/components/wallet/WalletDateField.vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import CategoryIcon from "@/components/wallet/CategoryIcon.vue";
import { useLedgerStore, type LedgerTransaction } from "@/store/ledger";

const ledger = useLedgerStore();
const selectedIds = ref<string[]>([]);
const settleOpen = ref(false);
const settleError = ref("");
const notice = ref("");
const deletingLink = ref<LedgerTransaction | null>(null);

const settleForm = reactive({
  accountName: "",
  date: ledger.today,
  remark: "",
  customAmount: "",
});

const accountChoices = computed(() =>
  (["资金账户", "信用账户", "充值账户", "理财账户", "应收应付"] as const).flatMap((group) =>
    [...ledger.accounts, ...ledger.debtAccounts]
      .filter((acc) => acc.category === group)
      .map((acc) => ({
        value: acc.name,
        label: `${acc.name} · ${acc.currency}`,
        icon: acc.path,
        group,
      }))
  )
);

const pendingList = computed(() => ledger.pendingReimbursements);
const completedList = computed(() => ledger.completedReimbursements);

watch(
  () => pendingList.value.map((item) => item.tx.id),
  (validIds) => {
    const valid = new Set(validIds);
    selectedIds.value = selectedIds.value.filter((id) => valid.has(id));
  }
);

const allPendingSelected = computed(
  () => pendingList.value.length > 0 && selectedIds.value.length === pendingList.value.length
);

function toggleAllPending() {
  if (allPendingSelected.value) selectedIds.value = [];
  else selectedIds.value = pendingList.value.map((item) => item.tx.id);
}

const settlingItems = computed(() => {
  const idSet = new Set(selectedIds.value);
  return pendingList.value.filter((item) => idSet.has(item.tx.id));
});

const targetCurrency = computed(() =>
  settleForm.accountName ? ledger.getAccountCurrency(settleForm.accountName) : ledger.baseCurrency
);

const estimatedSettleTotal = computed(() =>
  Number(
    settlingItems.value
      .reduce((sum, item) => {
        const srcCur = item.tx.currency ?? "CNY";
        const converted =
          srcCur === targetCurrency.value
            ? item.remaining
            : ledger.convertAmount(item.remaining, srcCur, targetCurrency.value);
        return Number.isFinite(converted) ? sum + converted : sum;
      }, 0)
      .toFixed(2)
  )
);

function openSettle(ids?: string[]) {
  if (ids?.length) selectedIds.value = [...ids];
  if (!selectedIds.value.length) return;
  settleError.value = "";
  notice.value = "";
  settleForm.accountName =
    settleForm.accountName && accountChoices.value.some((c) => c.value === settleForm.accountName)
      ? settleForm.accountName
      : accountChoices.value[0]?.value ?? "";
  settleForm.date = ledger.today;
  settleForm.remark = "";
  settleForm.customAmount =
    settlingItems.value.length === 1 ? String(estimatedSettleTotal.value || "") : "";
  settleOpen.value = true;
}

watch(
  () => settleForm.accountName,
  () => {
    if (settleOpen.value && settlingItems.value.length === 1) {
      settleForm.customAmount = String(estimatedSettleTotal.value || "");
    }
  }
);

function confirmSettle() {
  settleError.value = "";
  if (!settleForm.accountName) {
    settleError.value = "请选择报销款退回的账户。";
    return;
  }
  const customAmounts: Record<string, number> = {};
  if (settlingItems.value.length === 1 && settleForm.customAmount.trim() !== "") {
    const num = Number(settleForm.customAmount);
    if (!Number.isFinite(num) || num <= 0 || num > 1e12) {
      settleError.value = "请输入有效的报销入账金额。";
      return;
    }
    customAmounts[settlingItems.value[0].tx.id] = num;
  }
  const count = ledger.recordReimbursement(
    settlingItems.value.map((item) => item.tx.id),
    {
      accountName: settleForm.accountName,
      date: settleForm.date || ledger.today,
      remark: settleForm.remark,
      ...(Object.keys(customAmounts).length ? { customAmounts } : {}),
    }
  );
  if (!count) {
    settleError.value = "报销入账失败，请检查目标账户和可用汇率。";
    return;
  }
  notice.value = `已完成 ${count} 笔报销入账，已生成对应账户收入明细。`;
  selectedIds.value = [];
  settleOpen.value = false;
}

function unmarkReimbursable(txId: string) {
  ledger.toggleTransactionReimbursable(txId, false);
  selectedIds.value = selectedIds.value.filter((id) => id !== txId);
}

function confirmDeleteLinked() {
  if (!deletingLink.value) return;
  if (ledger.deleteTransaction(deletingLink.value.id)) {
    notice.value = "已撤回报销入账明细，对应原支出已自动恢复为待报销状态。";
    deletingLink.value = null;
  }
}
</script>

<template>
  <div class="reimb-view">
    <WalletPanel title="报销总览" subtitle="原支出保留在支出明细，报销入账后自动生成退回账户的收入明细">
      <dl class="ht-kpi-strip">
        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--expense" />
            待报销总额
          </dt>
          <dd class="ht-kpi-val ht-kpi-val--expense tnum">
            {{ ledger.formatCurrency(ledger.pendingReimbursementTotal) }}
          </dd>
          <dd class="ht-kpi-sub tnum">共 {{ pendingList.length }} 笔待报销账单</dd>
        </div>

        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--income" />
            本月已报销
          </dt>
          <dd class="ht-kpi-val ht-kpi-val--income tnum">
            {{ ledger.formatCurrency(ledger.reimbursedThisMonthTotal) }}
          </dd>
          <dd class="ht-kpi-sub">已退回至对应账户收入明细</dd>
        </div>

        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--repay" />
            累计已报销
          </dt>
          <dd class="ht-kpi-val ht-kpi-val--repay tnum">
            {{ ledger.formatCurrency(ledger.reimbursedAllTimeTotal) }}
          </dd>
          <dd class="ht-kpi-sub tnum">已办结 {{ completedList.length }} 笔</dd>
        </div>
      </dl>
      <p v-if="notice" class="reimb-notice" role="status">{{ notice }}</p>
    </WalletPanel>

    <WalletPanel title="待报销账单" :subtitle="`共 ${pendingList.length} 笔 · 勾选后可选择退回账户批量报销`">
      <template #actions>
        <button
          v-if="pendingList.length"
          type="button"
          class="ht-btn"
          @click="toggleAllPending"
        >
          {{ allPendingSelected ? "取消全选" : "全选待报销" }}
        </button>
        <button
          type="button"
          class="ht-btn wallet-primary"
          :disabled="!selectedIds.length"
          @click="openSettle()"
        >
          确认报销<span v-if="selectedIds.length" class="tnum">（{{ selectedIds.length }} 笔）</span>
        </button>
      </template>

      <ul v-if="pendingList.length" class="ht-list">
        <li v-for="item in pendingList" :key="item.tx.id" class="ht-row reimb-row">
          <label class="reimb-check">
            <input v-model="selectedIds" type="checkbox" :value="item.tx.id" />
            <span class="ht-icon-box ht-icon-box--expense">
              <CategoryIcon :icon="item.tx.icon" tone="expense" :size="18" />
            </span>
          </label>
          <div class="reimb-main">
            <div class="ht-row__title">
              {{ item.tx.name }}
              <span v-if="item.status === 'partial'" class="reimb-pill reimb-pill--partial">部分报销</span>
              <span v-else class="reimb-pill reimb-pill--pending">待报销</span>
            </div>
            <div class="ht-row__sub tnum">
              {{ item.tx.date }} · {{ item.tx.book || "默认账本" }} · {{ item.tx.category }}
              <template v-if="item.tx.subCategory"> / {{ item.tx.subCategory }}</template>
              · 支出账户：{{ item.tx.account }}
              <template v-if="item.tx.remark"> · {{ item.tx.remark }}</template>
            </div>
          </div>
          <div class="reimb-right">
            <div class="reimb-amt tnum">
              <strong class="tone-expense">-{{ ledger.formatCurrency(item.remaining, item.tx.currency || "CNY") }}</strong>
              <small v-if="item.reimbursed > 0">
                原额 {{ ledger.formatCurrency(item.tx.amount, item.tx.currency || "CNY") }} · 已报 {{ ledger.formatCurrency(item.reimbursed, item.tx.currency || "CNY") }}
              </small>
            </div>
            <div class="reimb-actions">
              <button type="button" class="ht-btn reimb-btn-ok" @click="openSettle([item.tx.id])">报销入账</button>
              <button
                v-if="item.reimbursed === 0"
                type="button"
                class="ht-btn"
                title="不再标记为待报销"
                @click="unmarkReimbursable(item.tx.id)"
              >
                取消标记
              </button>
            </div>
          </div>
        </li>
      </ul>
      <div v-else class="reimb-empty">
        <p class="ht-empty">当前没有待报销账单。在「记一笔」支出时勾选「标记为待报销」即可在此统一管理。</p>
        <button type="button" class="ht-btn" @click="ledger.openRecordModal({ type: 0, reimbursable: true })">
          + 记一笔待报销支出
        </button>
      </div>
    </WalletPanel>

    <WalletPanel title="已报销记录" :subtitle="`共 ${completedList.length} 笔已结清`">
      <ul v-if="completedList.length" class="ht-list">
        <li v-for="item in completedList" :key="item.tx.id" class="ht-row reimb-row reimb-row--done">
          <div class="ht-row__identity">
            <span class="ht-icon-box ht-icon-box--income">
              <CategoryIcon :icon="item.tx.icon" tone="income" :size="18" />
            </span>
            <div>
              <div class="ht-row__title">
                {{ item.tx.name }}
                <span class="reimb-pill reimb-pill--done">已报销</span>
              </div>
              <div class="ht-row__sub tnum">
                支出 {{ item.tx.date }}（{{ item.tx.account }}）
                <template v-if="item.latestReimbursedAt"> · 报销到账 {{ item.latestReimbursedAt }}</template>
              </div>
              <div v-if="item.linked.length" class="reimb-links">
                <span v-for="link in item.linked" :key="link.id" class="reimb-link-chip tnum">
                  退回「{{ link.account }}」 +{{ ledger.formatCurrency(link.amount, link.currency || "CNY") }}（{{ link.date }}）
                  <button type="button" class="reimb-link-del" @click="deletingLink = link">撤回</button>
                </span>
              </div>
            </div>
          </div>
          <div class="reimb-amt tnum">
            <strong class="tone-income">+{{ ledger.formatCurrency(item.reimbursed, item.tx.currency || "CNY") }}</strong>
            <small>原支出 {{ ledger.formatCurrency(item.tx.amount, item.tx.currency || "CNY") }}</small>
          </div>
        </li>
      </ul>
      <p v-else class="ht-empty">暂无已报销记录。</p>
    </WalletPanel>

    <!-- 报销入账弹窗 -->
    <WalletDialog v-if="settleOpen" title="确认报销并生成收入明细" @dismiss="settleOpen = false">
      <form class="wallet-fields" @submit.prevent="confirmSettle">
        <div class="settle-preview">
          <div class="settle-preview__head">
            <span>本次报销 {{ settlingItems.length }} 笔账单</span>
            <strong class="tnum tone-income">
              +{{ ledger.formatCurrency(estimatedSettleTotal, targetCurrency, { bypassPrivacy: true }) }}
            </strong>
          </div>
          <ul class="settle-preview__list">
            <li v-for="item in settlingItems" :key="item.tx.id" class="tnum">
              <span>{{ item.tx.name }}（{{ item.tx.date }}）</span>
              <span>{{ ledger.formatCurrency(item.remaining, item.tx.currency || "CNY", { bypassPrivacy: true }) }}</span>
            </li>
          </ul>
        </div>

        <WalletChoice
          v-model="settleForm.accountName"
          label="报销款退回账户"
          :choices="accountChoices"
          account-icons
        />

        <label v-if="settlingItems.length === 1">
          实际报销金额（{{ targetCurrency }}，支持部分报销）
          <input
            v-model="settleForm.customAmount"
            type="number"
            inputmode="decimal"
            step="0.01"
            min="0.01"
            class="tnum"
          />
        </label>

        <WalletDateField v-model="settleForm.date" label="报销入账日期" />

        <label>
          报销备注（选填）
          <input v-model.trim="settleForm.remark" type="text" maxlength="80" placeholder="例如：11月差旅报销打款" />
        </label>

        <p class="wallet-dialog-note">
          确认后将在「{{ settleForm.accountName || "所选账户" }}」自动生成 {{ settlingItems.length }} 笔报销收入明细并增加账户余额。
        </p>
        <p v-if="settleError" class="wallet-dialog-error" role="alert">{{ settleError }}</p>
        <div class="wallet-dialog-actions">
          <button type="button" class="ht-btn" @click="settleOpen = false">取消</button>
          <button type="submit" class="ht-btn wallet-primary">确认报销入账</button>
        </div>
      </form>
    </WalletDialog>

    <!-- 撤回报销入账弹窗 -->
    <WalletDialog v-if="deletingLink" title="撤回报销入账" @dismiss="deletingLink = null">
      <div class="wallet-fields">
        <p class="wallet-dialog-note">
          确定删除报销收入明细「{{ deletingLink.name }}」？删除后将撤回「{{ deletingLink.account }}」的余额增加，并将原支出恢复为待报销状态。
        </p>
        <div class="wallet-dialog-actions">
          <button type="button" class="ht-btn" @click="deletingLink = null">取消</button>
          <button type="button" class="ht-btn wallet-primary" @click="confirmDeleteLinked">确认撤回</button>
        </div>
      </div>
    </WalletDialog>
  </div>
</template>

<style scoped lang="scss">
.reimb-view {
  display: grid;
  gap: 16px;
}

.reimb-notice {
  margin: 10px 0 0;
  font-size: 13px;
  color: var(--ht-money-income-ink);
}

.reimb-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.reimb-check {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;

  input {
    width: 16px;
    height: 16px;
    accent-color: var(--ht-accent);
  }
}

.reimb-main {
  flex: 1;
  min-width: 220px;
}

.reimb-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.reimb-amt {
  text-align: right;

  strong {
    display: block;
    font-size: 15px;
  }

  small {
    display: block;
    font-size: 11.5px;
    color: var(--ht-ink-muted);
  }
}

.reimb-actions {
  display: flex;
  gap: 6px;
}

.reimb-btn-ok {
  border-color: rgba(108, 223, 183, 0.5);
  background: var(--ht-money-income-bg);
  color: var(--ht-money-income-ink);
  font-weight: 600;
}

.reimb-pill {
  display: inline-flex;
  align-items: center;
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: var(--ht-radius-pill);
  font-size: 11px;
  font-weight: 600;

  &--pending {
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
  }

  &--partial {
    background: var(--ht-money-repay-bg);
    color: #216dc0;
  }

  &--done {
    background: var(--ht-money-income-bg);
    color: var(--ht-money-income-ink);
  }
}

.reimb-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.reimb-link-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  border-radius: 7px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  font-size: 11.5px;
  color: var(--ht-ink-secondary);
}

.reimb-link-del {
  border: 0;
  background: transparent;
  color: var(--ht-accent);
  font-size: 11.5px;
  cursor: pointer;
  padding: 0 2px;
}

.reimb-empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.settle-preview {
  display: grid;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  font-size: 13px;
}

.settle-preview__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
}

.settle-preview__list {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 140px;
  overflow-y: auto;
  display: grid;
  gap: 4px;
  font-size: 12px;
  color: var(--ht-ink-secondary);

  li {
    display: flex;
    justify-content: space-between;
    gap: 8px;
  }
}

.tone-expense { color: var(--ht-money-expense); }
.tone-income { color: var(--ht-money-income-ink); }
</style>
