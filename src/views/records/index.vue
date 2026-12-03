<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { useRoute } from "vue-router";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import WalletChoice from "@/components/wallet/WalletChoice.vue";
import WalletDateField from "@/components/wallet/WalletDateField.vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import { useLedgerStore, type LedgerTransaction } from "@/store/ledger";

const ledger = useLedgerStore();
const route = useRoute();
const defaults = { from: "", to: "", account: "", category: "", tag: "", type: "", min: "", max: "" };
const filters = reactive({ ...defaults });
watch(() => route.query.type, type => {
  filters.type = type === "adjustment" ? "adjustment" : "";
}, { immediate: true });
const selectedBooks = ref<string[]>([]);
const bookPicker = ref<HTMLDetailsElement>();

function closeBooks(event: Event) {
  if (event.target instanceof Node && !bookPicker.value?.contains(event.target) && bookPicker.value) {
    bookPicker.value.open = false;
  }
}
function escapeBooks(event: KeyboardEvent) {
  if (!bookPicker.value?.open) return;
  event.stopPropagation();
  bookPicker.value.open = false;
  bookPicker.value.querySelector("summary")?.focus();
}
onMounted(() => {
  document.addEventListener("pointerdown", closeBooks);
  document.addEventListener("focusin", closeBooks);
});
onUnmounted(() => {
  document.removeEventListener("pointerdown", closeBooks);
  document.removeEventListener("focusin", closeBooks);
});
const types = ["支出", "收入", "转账", "还款"];
const tones = ["expense", "income", "transfer", "repay"];
const options = (label: string, values: string[]) => [
  { value: "", label }, ...[...new Set(values)].sort((a, b) => a.localeCompare(b, "zh-CN")).map(value => ({ value, label: value })),
];
const categoryChoices = computed(() => options("全部分类", ledger.reportTransactions.flatMap(tx =>
  [tx.category, ...(tx.subCategory ? [categoryName(tx)] : [])])));
const pageSize = 50;
const page = ref(1);
const deleting = ref<LedgerTransaction | null>(null);
const deleteError = ref("");

function categoryName(tx: LedgerTransaction) {
  return tx.subCategory ? `${tx.category} / ${tx.subCategory}` : tx.category;
}

function recordTypeLabel(tx: LedgerTransaction) {
  if (tx.balanceAdjustment === "balance-only") return "仅校准余额";
  return tx.balanceAdjustment ? `${types[tx.type]} · 余额校准` : types[tx.type];
}

function adjustmentDelta(tx: LedgerTransaction) {
  return (tx.balanceEffects?.[0]?.cents ?? 0) / 100;
}

const invalidRange = computed(() => (filters.from && filters.to && filters.from > filters.to) ||
  (filters.min !== "" && Number(filters.min) < 0) || (filters.max !== "" && Number(filters.max) < 0) ||
  (filters.min !== "" && filters.max !== "" && Number(filters.min) > Number(filters.max)));

const filtered = computed(() => {
  if (invalidRange.value) return [];
  const query = ledger.searchQuery.trim().toLowerCase();
  return ledger.transactions.filter(tx => {
    if (filters.type === "adjustment" ? !tx.balanceAdjustment : tx.balanceAdjustment === "balance-only") return false;
    if ((filters.from && tx.date < filters.from) || (filters.to && tx.date > filters.to)) return false;
    if ((selectedBooks.value.length && !selectedBooks.value.includes(tx.book || "默认账本")) ||
      (filters.type !== "" && filters.type !== "adjustment" && String(tx.type) !== filters.type)) return false;
    if (filters.account && ![tx.account, tx.toAccount, tx.debtAccount].includes(filters.account)) return false;
    if (filters.category && filters.category !== tx.category && filters.category !== categoryName(tx)) return false;
    if (filters.tag && !tx.tags?.includes(filters.tag)) return false;
    if (filters.min !== "" || filters.max !== "") {
      const amount = ledger.reportAmount(tx);
      if (!Number.isFinite(amount) || (filters.min !== "" && amount < Number(filters.min)) ||
        (filters.max !== "" && amount > Number(filters.max))) return false;
    }
    return !query || [tx.name, tx.remark, tx.category, tx.subCategory, tx.account, tx.toAccount, tx.debtAccount,
      ...(tx.tags || [])].join(" ").toLowerCase().includes(query);
  }).sort((a, b) => b.date.localeCompare(a.date));
});
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)));
const rows = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));
watch([filters, selectedBooks, () => ledger.searchQuery], () => { page.value = 1; });
watch(() => ledger.bookList.map(book => book.name), names => {
  selectedBooks.value = selectedBooks.value.filter(book => names.includes(book));
});
watch(pageCount, count => { page.value = Math.min(page.value, count); });

const totals = computed(() => {
  let income = 0;
  let expense = 0;
  let missing = 0;
  for (const tx of filtered.value) {
    if (tx.balanceAdjustment === "balance-only" || (tx.type !== 0 && tx.type !== 1)) continue;
    const amount = ledger.reportAmount(tx);
    if (!Number.isFinite(amount)) missing++;
    else if (tx.type === 1) income += Math.round(amount * 100);
    else expense += Math.round(amount * 100);
  }
  return { income: income / 100, expense: expense / 100, missing };
});

function csvCell(value: string | number | undefined) {
  let cell = String(value ?? "");
  if (typeof value === "string" && (/^\s*[=+@-]/.test(cell) || /^[\t\r\n]/.test(cell))) cell = "'" + cell;
  return '"' + cell.replace(/"/g, '""') + '"';
}

function exportCsv() {
  const header = ["流水 ID", "日期", "账本", "类型", "名称", "一级分类", "二级分类", "账户", "对方账户", "标签", "入账金额", "入账币种", "原币金额", "原币币种", "折算金额", "折算币种", "备注", "入账汇率（1 原币折合入账币）", "校准差额（账户原币）", "转账汇率（1 转出币折合转入币）", "到账金额", "到账币种"];
  const content = filtered.value.map(tx => {
    const amount = ledger.reportAmount(tx);
    return [tx.id, tx.date, tx.book || "默认账本", recordTypeLabel(tx), tx.name, tx.category, tx.subCategory, tx.account,
      tx.toAccount || tx.debtAccount, tx.tags?.join(" / "), tx.amount, tx.currency || "CNY",
      tx.originalAmount ?? tx.amount, tx.originalCurrency ?? tx.currency ?? "CNY",
      Number.isFinite(amount) ? Math.round(amount * 100) / 100 : undefined, ledger.baseCurrency, tx.remark, tx.exchangeRate,
      tx.balanceAdjustment ? adjustmentDelta(tx) : undefined, tx.transferExchange?.rate,
      ledger.transferReceivedAmount(tx), tx.transferExchange?.toCurrency];
  });
  const csv = [header, ...content].map(row => row.map(csvCell).join(",")).join("\r\n");
  const href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = href;
  link.download = `胡桃流水-${ledger.today}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function resetFilters() {
  Object.assign(filters, defaults);
  selectedBooks.value = [];
  ledger.searchQuery = "";
}

function deleteRecord() {
  if (!deleting.value) return;
  if (ledger.deleteTransaction(deleting.value.id)) deleting.value = null;
  else deleteError.value = "无法撤回此笔流水的余额变动，请核对账户和汇率。";
}
</script>

<template>
  <WalletPage title="全量流水" description="跨账本查询、核对和导出交易">
    <template #actions>
      <button type="button" class="ht-btn" :disabled="!filtered.length" @click="exportCsv">导出筛选结果 CSV</button>
    </template>
    <WalletPanel title="筛选流水">
      <template #actions><button type="button" class="ht-btn" @click="resetFilters">清空筛选</button></template>
      <div class="filter-grid">
        <label>搜索<input v-model="ledger.searchQuery" type="search" placeholder="名称、备注或标签" /></label>
        <WalletDateField v-model="filters.from" label="开始日期" />
        <WalletDateField v-model="filters.to" label="结束日期" end />
        <div class="book-filter">
          <span id="record-books-label">账本</span>
          <details ref="bookPicker" aria-labelledby="record-books-label" @keydown.esc="escapeBooks">
            <summary>{{ selectedBooks.length ? `已选 ${selectedBooks.length} 个账本` : "全部账本" }}</summary>
            <div class="book-options">
              <label v-for="book in ledger.bookList" :key="book.id">
                <input v-model="selectedBooks" type="checkbox" :value="book.name" />{{ book.name }}
              </label>
            </div>
          </details>
        </div>
        <WalletChoice v-model="filters.account" label="账户" :choices="options('全部账户', [...ledger.accounts, ...ledger.debtAccounts].map(account => account.name))" />
        <WalletChoice v-model="filters.category" label="分类" :choices="categoryChoices" />
        <WalletChoice v-model="filters.tag" label="标签" :choices="options('全部标签', ledger.tags.map(tag => tag.name))" />
        <WalletChoice v-model="filters.type" label="交易类型" :choices="[{ value: '', label: '全部类型' }, ...types.map((label, index) => ({ value: String(index), label })), { value: 'adjustment', label: '余额校准' }]" />
        <label>最低金额（{{ ledger.baseCurrency }}）<input v-model="filters.min" inputmode="decimal" type="number" min="0" step="0.01" /></label>
        <label>最高金额（{{ ledger.baseCurrency }}）<input v-model="filters.max" inputmode="decimal" type="number" min="0" step="0.01" /></label>
      </div>
      <p v-if="invalidRange" class="wallet-dialog-error" role="alert">请检查日期和金额范围的起止顺序。</p>
    </WalletPanel>
    <WalletPanel :title="filters.type === 'adjustment' ? '校准记录' : '流水明细'" :subtitle="`共 ${filtered.length} 笔`">
      <div v-if="filters.type !== 'adjustment'" class="record-totals">
        <span>收入 <strong class="tnum tone-income">{{ ledger.formatCurrency(totals.income) }}</strong></span>
        <span>支出 <strong class="tnum tone-expense">{{ ledger.formatCurrency(totals.expense) }}</strong></span>
        <span>结余 <strong class="tnum">{{ ledger.formatCurrency(totals.income - totals.expense) }}</strong></span>
      </div>
      <p v-if="filters.type !== 'adjustment' && totals.missing" class="ht-empty">有 {{ totals.missing }} 笔收支缺少汇率，未计入汇总。</p>
      <div v-if="rows.length" class="record-table" tabindex="0" role="region" aria-label="流水明细">
        <table>
          <thead><tr><th>日期 / 账本</th><th>流水 / 分类</th><th>账户</th><th class="amount">{{ filters.type === "adjustment" ? "校准差额" : "金额" }}</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="tx in rows" :key="tx.id">
              <td><span class="tnum">{{ tx.date }}</span><small>{{ tx.book || "默认账本" }}</small></td>
              <td><strong>{{ tx.name }}</strong><small>{{ categoryName(tx) }}<template v-if="tx.remark"> · {{ tx.remark }}</template></small></td>
              <td>{{ tx.account }}<small v-if="tx.toAccount || tx.debtAccount">转至 {{ tx.toAccount || tx.debtAccount }}</small></td>
              <td class="amount">
                <span v-if="filters.type === 'adjustment'" class="tnum">{{ adjustmentDelta(tx) > 0 ? "+" : "" }}{{ ledger.formatCurrency(adjustmentDelta(tx), tx.originalCurrency) }}</span>
                <span v-else class="tnum" :class="'tone-' + tones[tx.type]">{{ ledger.formatCurrency(tx.amount, tx.currency || "CNY") }}</span>
                <small>{{ recordTypeLabel(tx) }}<template v-if="filters.type !== 'adjustment' && tx.originalAmount != null && tx.originalCurrency"> · {{ ledger.formatCurrency(tx.originalAmount, tx.originalCurrency) }}</template></small>
                <small v-if="tx.exchangeRate !== undefined" class="tnum">1 {{ tx.originalCurrency }} = {{ tx.exchangeRate }} {{ tx.currency }}</small>
                <template v-if="tx.transferExchange">
                  <small class="tnum">到账 <span class="tone-transfer">{{ ledger.formatCurrency(ledger.transferReceivedAmount(tx) ?? NaN, tx.transferExchange.toCurrency) }}</span></small>
                  <small class="tnum">1 {{ tx.transferExchange.fromCurrency }} = {{ tx.transferExchange.rate }} {{ tx.transferExchange.toCurrency }}</small>
                </template>
              </td>
              <td><div class="row-actions">
                <button v-if="tx.balanceAdjustment !== 'balance-only'" class="ht-btn" type="button" :aria-label="`编辑 ${tx.name}`" @click="ledger.openTransactionEdit(tx)">编辑</button>
                <button class="ht-btn" type="button" :aria-label="`删除 ${tx.name}`" @click="deleteError = ''; deleting = tx">删除</button>
              </div></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="ht-empty">{{ ledger.loadingWallet ? "正在读取流水…" : "当前条件下暂无流水。" }}</p>
      <div v-if="pageCount > 1" class="pagination">
        <button class="ht-btn" type="button" :disabled="page === 1" @click="page--">上一页</button>
        <span class="tnum" aria-live="polite">{{ page }} / {{ pageCount }}</span>
        <button class="ht-btn" type="button" :disabled="page === pageCount" @click="page++">下一页</button>
      </div>
    </WalletPanel>
    <WalletDialog v-if="deleting" title="删除流水" @dismiss="deleting = null">
      <div class="wallet-fields">
        <p class="wallet-dialog-note">删除「{{ deleting.name }}」并撤回账户余额变动？</p>
        <p v-if="!deleting.balanceEffects" class="wallet-dialog-note">旧流水按当前汇率和原币金额计算余额变动。</p>
        <p v-if="deleteError" class="wallet-dialog-error" role="alert">{{ deleteError }}</p>
        <div class="wallet-dialog-actions">
          <button type="button" class="ht-btn" @click="deleting = null">取消</button>
          <button type="button" class="ht-btn wallet-primary" @click="deleteRecord">删除流水</button>
        </div>
      </div>
    </WalletDialog>
  </WalletPage>
</template>

<style scoped lang="scss">
.filter-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 1050px) { .filter-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 620px) {
  .filter-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .filter-grid > label:first-child { grid-column: 1 / -1; }
}
.filter-grid > label { display: grid; gap: 5px; font-size: 13px; }
.filter-grid input { box-sizing: border-box; width: 100%; min-height: 36px; border: 1px solid var(--ht-line); border-radius: 9px; padding: 0 9px; background: var(--ht-surface); color: var(--ht-ink); font: inherit; }
.book-filter { position: relative; min-width: 0; display: grid; gap: 5px; font-size: 13px; }
.book-filter summary { box-sizing: border-box; min-height: 36px; padding: 7px 9px; border: 1px solid var(--ht-line); border-radius: 9px; cursor: pointer; }
.book-options { position: absolute; z-index: 12; inset: calc(100% + 5px) 0 auto; max-height: 230px; overflow: auto; padding: 6px; border: 1px solid var(--ht-line); border-radius: 12px; background: var(--ht-surface); box-shadow: var(--ht-shadow-float); }
.book-options label { display: flex; align-items: center; gap: 5px; padding: 5px; border-radius: 7px; overflow-wrap: anywhere; }
.book-options label:hover { background: var(--ht-surface-hover); }
.book-options input { width: auto; min-height: 0; accent-color: var(--ht-ink); }
.record-totals, .row-actions, .pagination { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.record-totals { column-gap: 24px; font-size: 13px; }
.record-table { overflow: auto; }
table { width: 100%; border-collapse: collapse; font-size: 13px; text-align: left; }
th, td { padding: 10px 8px; border-bottom: 1px solid var(--ht-line); }
th { white-space: nowrap; color: var(--ht-ink-secondary); }
td:first-child, .amount { white-space: nowrap; }
td small { display: block; margin-top: 3px; color: var(--ht-ink-secondary); overflow-wrap: anywhere; }
.amount { text-align: right; }
.row-actions { flex-wrap: nowrap; }
.row-actions button { white-space: nowrap; }
.pagination { justify-content: center; }
.tone-expense { color: var(--ht-money-expense); }
.tone-income { color: var(--ht-money-income); }
.tone-transfer { color: var(--ht-money-transfer); }
.tone-repay { color: var(--ht-money-repay); }
</style>
