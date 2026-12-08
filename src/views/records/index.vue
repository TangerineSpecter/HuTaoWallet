<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import WalletChoice from "@/components/wallet/WalletChoice.vue";
import WalletDateField from "@/components/wallet/WalletDateField.vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import RefundDialog from "@/components/wallet/RefundDialog.vue";
import ReimbursementPanel from "@/views/records/ReimbursementPanel.vue";
import { useLedgerStore, type LedgerTransaction } from "@/store/ledger";

const ledger = useLedgerStore();
const route = useRoute();
const router = useRouter();

type ViewMode = "records" | "reimburse";
const viewMode = ref<ViewMode>(route.query.view === "reimburse" ? "reimburse" : "records");

watch(
  () => route.query.view,
  (v) => {
    viewMode.value = v === "reimburse" ? "reimburse" : "records";
  }
);

function switchView(next: ViewMode) {
  viewMode.value = next;
  const query = { ...route.query };
  if (next === "reimburse") query.view = "reimburse";
  else delete query.view;
  void router.replace({ query });
}

const defaults = { from: "", to: "", account: "", category: "", tag: "", type: "", min: "", max: "" };
const filters = reactive({ ...defaults });
watch(() => route.query.type, (type) => {
  if (type === "adjustment" || type === "reimbursable" || type === "refund-link") {
    filters.type = type;
  } else {
    filters.type = "";
  }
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
  { value: "", label },
  ...[...new Set(values)].sort((a, b) => a.localeCompare(b, "zh-CN")).map((value) => ({ value, label: value })),
];
const categoryChoices = computed(() => options("全部分类", ledger.transactions.flatMap((tx) =>
  [tx.category, ...(tx.subCategory ? [categoryName(tx)] : [])])));

const pageSize = 50;
const page = ref(1);
const deleting = ref<LedgerTransaction | null>(null);
const refunding = ref<LedgerTransaction | null>(null);
const deleteError = ref("");

/* ── 批量操作 ── */
const selectedIds = ref<string[]>([]);
const batchModal = ref<"category" | "tag" | "book" | "delete" | null>(null);
const batchNotice = ref("");
const batchForm = reactive({
  book: ledger.currentBook,
  category: "",
  subCategory: "",
  tag: "",
  tagMode: "add" as "add" | "remove",
});

function categoryName(tx: LedgerTransaction) {
  return tx.subCategory ? `${tx.category} / ${tx.subCategory}` : tx.category;
}

function recordTypeLabel(tx: LedgerTransaction) {
  if (tx.balanceAdjustment === "balance-only") return "仅校准余额";
  if (tx.balanceAdjustment) return `${types[tx.type]} · 余额校准`;
  if (tx.reimbursementOf) return "收入 · 报销入账";
  if (tx.refundOf) return "收入 · 退款返现";
  if (tx.excludeFromReports) return `${types[tx.type]} · 不计收支`;
  return types[tx.type];
}

function adjustmentDelta(tx: LedgerTransaction) {
  return (tx.balanceEffects?.[0]?.cents ?? 0) / 100;
}

function displayAmount(tx: LedgerTransaction) {
  if ((tx.type === 2 || tx.type === 3) && tx.originalAmount != null && tx.originalCurrency) {
    return { amount: tx.originalAmount, currency: tx.originalCurrency };
  }
  return { amount: tx.amount, currency: tx.currency || "CNY" };
}

const invalidRange = computed(() => (filters.from && filters.to && filters.from > filters.to) ||
  (filters.min !== "" && Number(filters.min) < 0) || (filters.max !== "" && Number(filters.max) < 0) ||
  (filters.min !== "" && filters.max !== "" && Number(filters.min) > Number(filters.max)));

const filtered = computed(() => {
  if (invalidRange.value) return [];
  const query = ledger.searchQuery.trim().toLowerCase();
  return ledger.transactions.filter((tx) => {
    if (filters.type === "adjustment") {
      if (!tx.balanceAdjustment) return false;
    } else if (filters.type === "reimbursable") {
      if (tx.type !== 0 || !tx.reimbursable) return false;
    } else if (filters.type === "refund-link") {
      if (!tx.refundOf && !tx.reimbursementOf && ledger.getRefundedAmount(tx) <= 0) return false;
    } else {
      if (tx.balanceAdjustment === "balance-only") return false;
      if (filters.type !== "" && String(tx.type) !== filters.type) return false;
    }
    if ((filters.from && tx.date < filters.from) || (filters.to && tx.date > filters.to)) return false;
    if (selectedBooks.value.length && !selectedBooks.value.includes(tx.book || "默认账本")) return false;
    if (filters.account && ![tx.account, tx.toAccount, tx.debtAccount].includes(filters.account)) return false;
    if (filters.category && filters.category !== tx.category && filters.category !== categoryName(tx)) return false;
    if (filters.tag && !tx.tags?.includes(filters.tag)) return false;
    if (filters.min !== "" || filters.max !== "") {
      if (ledger.hasMissingRate(tx)) return false;
      const amount = ledger.reportAmount(tx);
      if (filters.min !== "" && amount < Number(filters.min)) return false;
      if (filters.max !== "" && amount > Number(filters.max)) return false;
    }
    return !query || [tx.name, tx.remark, tx.category, tx.subCategory, tx.account, tx.toAccount, tx.debtAccount,
      ...(tx.tags || [])].join(" ").toLowerCase().includes(query);
  }).sort((a, b) => b.date.localeCompare(a.date));
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)));
const rows = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));

watch([filters, selectedBooks, () => ledger.searchQuery], () => {
  page.value = 1;
  selectedIds.value = [];
});
watch(() => ledger.bookList.map((book) => book.name), (names) => {
  selectedBooks.value = selectedBooks.value.filter((book) => names.includes(book));
});
watch(pageCount, (count) => { page.value = Math.min(page.value, count); });
watch(() => ledger.transactions.map((tx) => tx.id), (ids) => {
  const valid = new Set(ids);
  selectedIds.value = selectedIds.value.filter((id) => valid.has(id));
});

const allPageSelected = computed(() =>
  rows.value.length > 0 && rows.value.every((tx) => selectedIds.value.includes(tx.id))
);

function toggleSelectAllPage() {
  const pageIds = rows.value.map((tx) => tx.id);
  if (allPageSelected.value) {
    const remove = new Set(pageIds);
    selectedIds.value = selectedIds.value.filter((id) => !remove.has(id));
  } else {
    selectedIds.value = [...new Set([...selectedIds.value, ...pageIds])];
  }
}

const totals = computed(() => {
  let income = 0;
  let expense = 0;
  let missing = 0;
  for (const tx of filtered.value) {
    if (tx.balanceAdjustment === "balance-only" || tx.excludeFromReports || (tx.type !== 0 && tx.type !== 1)) continue;
    if (ledger.hasMissingRate(tx)) {
      missing++;
      continue;
    }
    const amount = ledger.reportAmount(tx);
    if (tx.type === 1) income += Math.round(amount * 100);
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
  const content = filtered.value.map((tx) => {
    const amount = ledger.hasMissingRate(tx) ? undefined : ledger.reportAmount(tx);
    return [tx.id, tx.date, tx.book || "默认账本", recordTypeLabel(tx), tx.name, tx.category, tx.subCategory, tx.account,
      tx.toAccount || tx.debtAccount, tx.tags?.join(" / "), tx.amount, tx.currency || "CNY",
      tx.originalAmount ?? tx.amount, tx.originalCurrency ?? tx.currency ?? "CNY",
      amount === undefined ? undefined : Math.round(amount * 100) / 100, ledger.baseCurrency, tx.remark, tx.exchangeRate,
      tx.balanceAdjustment ? adjustmentDelta(tx) : undefined, tx.transferExchange?.rate,
      ledger.transferReceivedAmount(tx), tx.transferExchange?.toCurrency];
  });
  const csv = [header, ...content].map((row) => row.map(csvCell).join(",")).join("\r\n");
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

const batchCategoryOptions = computed(() =>
  ledger.currentCategories
    .filter((c) => c.type === 0 || c.type === 1)
    .map((c) => ({ value: `${c.type}::${c.name}`, label: `${c.name}（${c.type === 0 ? "支出" : "收入"}）`, icon: c.icon }))
);
const batchSubCategoryOptions = computed(() => {
  const [rawType, rawName] = batchForm.category.split("::");
  const cat = ledger.currentCategories.find((c) => String(c.type) === rawType && c.name === rawName);
  return [{ value: "", label: "保持默认/不变" }, ...(cat?.subCategories.map((s) => ({ value: s.name, label: s.name, icon: s.icon })) ?? [])];
});

function openBatch(mode: NonNullable<typeof batchModal.value>) {
  batchNotice.value = "";
  if (mode === "book") batchForm.book = ledger.currentBook;
  if (mode === "category") {
    batchForm.category = batchCategoryOptions.value[0]?.value ?? "";
    batchForm.subCategory = "";
  }
  if (mode === "tag") {
    batchForm.tag = ledger.tags[0]?.name ?? "";
    batchForm.tagMode = "add";
  }
  batchModal.value = mode;
}

function applyBatch() {
  if (!selectedIds.value.length || !batchModal.value) return;
  if (batchModal.value === "delete") {
    const count = ledger.batchDeleteTransactions([...selectedIds.value]);
    batchNotice.value = `已批量删除 ${count} 笔流水并撤回对应余额变动。`;
    selectedIds.value = [];
  } else if (batchModal.value === "book") {
    const count = ledger.batchUpdateTransactions(selectedIds.value, { book: batchForm.book });
    batchNotice.value = `已将 ${count} 笔流水迁移至「${batchForm.book}」。`;
  } else if (batchModal.value === "category" && batchForm.category) {
    const [rawType, rawName] = batchForm.category.split("::");
    const targetType = rawType === "1" ? 1 : 0;
    const count = ledger.batchUpdateTransactions(selectedIds.value, {
      category: rawName,
      subCategory: batchForm.subCategory || undefined,
      targetType,
    });
    batchNotice.value = count
      ? `已更新 ${count} 笔${targetType === 1 ? "收入" : "支出"}流水的分类。`
      : `所选流水中没有可匹配该${targetType === 1 ? "收入" : "支出"}分类的记录。`;
  } else if (batchModal.value === "tag" && batchForm.tag) {
    const count = ledger.batchUpdateTransactions(selectedIds.value,
      batchForm.tagMode === "add" ? { addTag: batchForm.tag } : { removeTag: batchForm.tag });
    batchNotice.value = `已${batchForm.tagMode === "add" ? "添加" : "移除"} ${count} 笔流水的标签「${batchForm.tag}」。`;
  }
  batchModal.value = null;
}
</script>

<template>
  <WalletPage
    :title="viewMode === 'reimburse' ? '报销管理' : '全量流水'"
    :description="viewMode === 'reimburse' ? '追踪待报销支出与已报销入账记录，一键退回目标账户' : '跨账本查询、退款、批量整理和导出交易'"
  >
    <template #actions>
      <div class="ht-seg" role="tablist" aria-label="流水视图切换">
        <button
          type="button"
          role="tab"
          :aria-selected="viewMode === 'records'"
          :class="{ 'is-active': viewMode === 'records' }"
          @click="switchView('records')"
        >
          全部流水
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="viewMode === 'reimburse'"
          :class="{ 'is-active': viewMode === 'reimburse' }"
          @click="switchView('reimburse')"
        >
          报销管理
          <span v-if="ledger.pendingReimbursements.length" class="reimb-badge tnum">
            {{ ledger.pendingReimbursements.length }}
          </span>
        </button>
      </div>
      <button
        v-if="viewMode === 'records'"
        type="button"
        class="ht-btn"
        :disabled="!filtered.length"
        @click="exportCsv"
      >
        导出筛选结果 CSV
      </button>
    </template>

    <ReimbursementPanel v-if="viewMode === 'reimburse'" />

    <template v-else>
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
          <WalletChoice
            v-model="filters.type"
            label="交易类型"
            :choices="[
              { value: '', label: '全部类型' },
              ...types.map((label, index) => ({ value: String(index), label })),
              { value: 'reimbursable', label: '待报销 / 报销支出' },
              { value: 'refund-link', label: '退款与报销关联' },
              { value: 'adjustment', label: '余额校准' },
            ]"
          />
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

        <!-- 批量操作工具条 -->
        <div v-if="selectedIds.length" class="batch-bar" role="region" aria-label="批量操作">
          <span class="batch-bar__count tnum">已选 <strong>{{ selectedIds.length }}</strong> 笔</span>
          <div class="batch-bar__actions">
            <button type="button" class="ht-btn" @click="openBatch('category')">改分类</button>
            <button v-if="ledger.tags.length" type="button" class="ht-btn" @click="openBatch('tag')">改标签</button>
            <button type="button" class="ht-btn" @click="openBatch('book')">迁账本</button>
            <button type="button" class="ht-btn batch-bar__danger" @click="openBatch('delete')">批量删除</button>
            <button type="button" class="ht-btn" @click="selectedIds = []">取消选择</button>
          </div>
        </div>
        <p v-if="batchNotice" class="batch-notice" role="status">{{ batchNotice }}</p>

        <div v-if="rows.length" class="record-table" tabindex="0" role="region" aria-label="流水明细">
          <table>
            <thead>
              <tr>
                <th class="col-check">
                  <input
                    type="checkbox"
                    :checked="allPageSelected"
                    aria-label="全选本页流水"
                    @change="toggleSelectAllPage"
                  />
                </th>
                <th>日期 / 账本</th>
                <th>流水 / 分类</th>
                <th>账户</th>
                <th class="amount">{{ filters.type === "adjustment" ? "校准差额" : "金额" }}</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="tx in rows" :key="tx.id" :class="{ 'is-selected-row': selectedIds.includes(tx.id) }">
                <td class="col-check">
                  <input
                    v-model="selectedIds"
                    type="checkbox"
                    :value="tx.id"
                    :aria-label="`选择 ${tx.name}`"
                  />
                </td>
                <td><span class="tnum">{{ tx.date }}</span><small>{{ tx.book || "默认账本" }}</small></td>
                <td>
                  <div class="tx-cell-title">
                    <strong>{{ tx.name }}</strong>
                    <span
                      v-if="tx.type === 0 && tx.reimbursable"
                      class="rec-pill"
                      :class="`rec-pill--${ledger.getReimbursementStatus(tx)}`"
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
                      class="rec-pill rec-pill--refund"
                    >
                      {{
                        ledger.getRefundedAmount(tx) + 0.005 >= tx.amount
                          ? "已全额退款"
                          : `已退 ${ledger.formatCurrency(ledger.getRefundedAmount(tx), tx.currency || "CNY")}`
                      }}
                    </span>
                    <span v-if="tx.type === 1 && tx.reimbursementOf" class="rec-pill rec-pill--completed">报销入账</span>
                    <span v-if="tx.type === 1 && tx.refundOf" class="rec-pill rec-pill--completed">退款入账</span>
                  </div>
                  <small>
                    {{ categoryName(tx) }}
                    <template v-if="tx.tags?.length"> · {{ tx.tags.map(t => `#${t}`).join(" ") }}</template>
                    <template v-if="tx.remark"> · {{ tx.remark }}</template>
                  </small>
                </td>
                <td>{{ tx.account }}<small v-if="tx.toAccount || tx.debtAccount">转至 {{ tx.toAccount || tx.debtAccount }}</small></td>
                <td class="amount">
                  <span v-if="filters.type === 'adjustment'" class="tnum">{{ adjustmentDelta(tx) > 0 ? "+" : "" }}{{ ledger.formatCurrency(adjustmentDelta(tx), tx.originalCurrency) }}</span>
                  <span v-else class="tnum" :class="'tone-' + tones[tx.type]">{{ ledger.formatCurrency(displayAmount(tx).amount, displayAmount(tx).currency) }}</span>
                  <small>{{ recordTypeLabel(tx) }}<template v-if="filters.type !== 'adjustment' && tx.type !== 2 && tx.type !== 3 && tx.originalAmount != null && tx.originalCurrency"> · {{ ledger.formatCurrency(tx.originalAmount, tx.originalCurrency) }}</template></small>
                  <small v-if="tx.exchangeRate !== undefined" class="tnum">1 {{ tx.originalCurrency }} = {{ tx.exchangeRate }} {{ tx.currency }}</small>
                  <template v-if="tx.transferExchange">
                    <small class="tnum">到账 <span class="tone-transfer">{{ ledger.formatCurrency(ledger.transferReceivedAmount(tx) ?? NaN, tx.transferExchange.toCurrency) }}</span></small>
                    <small class="tnum">1 {{ tx.transferExchange.fromCurrency }} = {{ tx.transferExchange.rate }} {{ tx.transferExchange.toCurrency }}</small>
                  </template>
                </td>
                <td>
                  <div class="row-actions">
                    <button
                      v-if="tx.type === 0 && !tx.balanceAdjustment"
                      class="ht-btn row-action-refund"
                      type="button"
                      :aria-label="`退款 ${tx.name}`"
                      @click="refunding = tx"
                    >
                      退款
                    </button>
                    <button v-if="tx.balanceAdjustment !== 'balance-only'" class="ht-btn" type="button" :aria-label="`编辑 ${tx.name}`" @click="ledger.openTransactionEdit(tx)">编辑</button>
                    <button class="ht-btn" type="button" :aria-label="`删除 ${tx.name}`" @click="deleteError = ''; deleting = tx">删除</button>
                  </div>
                </td>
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
    </template>

    <RefundDialog :transaction="refunding" @dismiss="refunding = null" />

    <WalletDialog v-if="deleting" title="删除流水" @dismiss="deleting = null">
      <div class="wallet-fields">
        <p class="wallet-dialog-note">删除「{{ deleting.name }}」并撤回账户余额变动？</p>
        <p v-if="!deleting.balanceEffects" class="wallet-dialog-note">旧流水未参与账户余额计算，删除不会改动余额。</p>
        <p v-if="deleteError" class="wallet-dialog-error" role="alert">{{ deleteError }}</p>
        <div class="wallet-dialog-actions">
          <button type="button" class="ht-btn" @click="deleting = null">取消</button>
          <button type="button" class="ht-btn wallet-primary" @click="deleteRecord">删除流水</button>
        </div>
      </div>
    </WalletDialog>

    <WalletDialog v-if="batchModal" :title="batchModal === 'delete' ? '批量删除流水' : batchModal === 'category' ? '批量修改分类' : batchModal === 'tag' ? '批量编辑标签' : '批量迁移账本'" @dismiss="batchModal = null">
      <form class="wallet-fields" @submit.prevent="applyBatch">
        <p class="wallet-dialog-note tnum">当前共选中 {{ selectedIds.length }} 笔流水。</p>
        <template v-if="batchModal === 'book'">
          <WalletChoice v-model="batchForm.book" label="目标账本" :choices="ledger.books.map(name => ({ value: name, label: name }))" />
        </template>
        <template v-else-if="batchModal === 'category'">
          <WalletChoice v-model="batchForm.category" label="一级分类（仅作用于收支流水）" :choices="batchCategoryOptions" @update:model-value="batchForm.subCategory = ''" />
          <WalletChoice v-model="batchForm.subCategory" label="二级分类" :choices="batchSubCategoryOptions" />
        </template>
        <template v-else-if="batchModal === 'tag'">
          <WalletChoice v-model="batchForm.tagMode" label="操作方式" :choices="[{ value: 'add', label: '追加标签' }, { value: 'remove', label: '移除标签' }]" />
          <WalletChoice v-model="batchForm.tag" label="目标标签" :choices="ledger.tags.map(t => ({ value: t.name, label: t.name }))" />
        </template>
        <template v-else-if="batchModal === 'delete'">
          <p class="wallet-dialog-note">批量删除后将逐笔撤回对应账户余额变动，此操作不可撤销。</p>
        </template>
        <div class="wallet-dialog-actions">
          <button type="button" class="ht-btn" @click="batchModal = null">取消</button>
          <button type="submit" class="ht-btn wallet-primary">确认执行</button>
        </div>
      </form>
    </WalletDialog>
  </WalletPage>
</template>

<style scoped lang="scss">
.filter-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 1050px) { .filter-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 680px) { .filter-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.filter-grid label, .book-filter { display: grid; gap: 6px; font-size: 12.5px; color: var(--ht-ink-secondary); }
.filter-grid input { height: 36px; border: 1px solid var(--ht-line); border-radius: 9px; padding: 0 10px; background: var(--ht-surface); color: var(--ht-ink); }
.book-filter details { position: relative; }
.book-filter summary { height: 36px; display: flex; align-items: center; padding: 0 10px; border: 1px solid var(--ht-line); border-radius: 9px; background: var(--ht-surface); color: var(--ht-ink); cursor: pointer; list-style: none; }
.book-options { position: absolute; left: 0; right: 0; top: 40px; z-index: 20; display: grid; gap: 6px; padding: 8px 10px; border-radius: 12px; border: 1px solid var(--ht-line); background: var(--ht-surface); box-shadow: var(--ht-shadow-float); }
.book-options label { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.record-totals { display: flex; flex-wrap: wrap; gap: 16px; margin-bottom: 12px; font-size: 13px; color: var(--ht-ink-secondary); }
.record-totals strong { margin-left: 6px; font-size: 15px; }
.batch-bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; padding: 9px 12px; margin-bottom: 12px; border-radius: 11px; background: var(--ht-surface-subtle); border: 1px solid var(--ht-line-strong); }
.batch-bar__count { font-size: 13px; color: var(--ht-ink); }
.batch-bar__actions { display: flex; flex-wrap: wrap; gap: 6px; }
.batch-bar__danger { color: var(--ht-accent); border-color: var(--ht-accent-border); }
.batch-notice { margin: 0 0 10px; font-size: 13px; color: var(--ht-money-income-ink); }
.record-table { overflow-x: auto; }
.record-table table { width: 100%; border-collapse: collapse; font-size: 13px; }
.record-table th, .record-table td { text-align: left; padding: 10px 8px; border-bottom: 1px solid var(--ht-line); vertical-align: top; }
.record-table th { font-size: 12px; color: var(--ht-ink-muted); font-weight: 600; }
.record-table td small { display: block; color: var(--ht-ink-muted); font-size: 11.5px; margin-top: 2px; }
.record-table .col-check { width: 32px; padding-right: 2px; }
.record-table .col-check input { width: 15px; height: 15px; accent-color: var(--ht-accent); cursor: pointer; }
.record-table tr.is-selected-row td { background: rgba(225, 76, 46, 0.035); }
.tx-cell-title { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.rec-pill { display: inline-flex; align-items: center; padding: 1px 6px; border-radius: var(--ht-radius-pill); font-size: 10.5px; font-weight: 600; }
.rec-pill--pending { background: var(--ht-accent-soft); color: var(--ht-accent); }
.rec-pill--partial { background: var(--ht-money-repay-bg); color: #216dc0; }
.rec-pill--completed { background: var(--ht-money-income-bg); color: var(--ht-money-income-ink); }
.rec-pill--refund { background: var(--ht-money-transfer-bg); color: var(--ht-money-transfer); }
.record-table .amount { text-align: right; white-space: nowrap; }
.row-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.row-action-refund { color: var(--ht-money-income-ink); border-color: rgba(108, 223, 183, 0.45); }
.pagination { display: flex; align-items: center; justify-content: flex-end; gap: 10px; margin-top: 12px; font-size: 13px; }
.reimb-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 16px; height: 16px; padding: 0 5px; margin-left: 4px; border-radius: var(--ht-radius-pill); background: var(--ht-accent); color: #fff; font-size: 10.5px; font-weight: 700; }
.tone-expense { color: var(--ht-money-expense); }
.tone-income { color: var(--ht-money-income); }
.tone-transfer { color: var(--ht-money-transfer); }
.tone-repay { color: var(--ht-money-repay); }
</style>
