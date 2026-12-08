<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { Delete, Edit, Plus } from "@icon-park/vue-next";
import WalletChoice from "@/components/wallet/WalletChoice.vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import CategoryIcon from "@/components/wallet/CategoryIcon.vue";
import { useLedgerStore, type QuickTemplate, type RecordType } from "@/store/ledger";

const ledger = useLedgerStore();
const notice = ref("");
const modalOpen = ref(false);
const editingId = ref<string | null>(null);
const modalError = ref("");

const form = reactive({
  label: "",
  name: "",
  type: 0 as RecordType,
  book: ledger.currentBook,
  category: "",
  subCategory: "",
  icon: "#icon-canyin",
  amountText: "",
  account: "",
  toAccount: "",
  debtAccount: "",
  remark: "",
  reimbursable: false,
  excludeFromReports: false,
});

const typeChoices = [
  { value: "0", label: "支出" },
  { value: "1", label: "收入" },
  { value: "2", label: "转账" },
  { value: "3", label: "还款" },
];

const typeLabels = ["支出", "收入", "转账", "还款"];
const toneMap = ["expense", "income", "transfer", "repay"] as const;

const bookChoices = computed(() => ledger.books.map((name) => ({ value: name, label: name })));

const allAccountChoices = computed(() =>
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

const debtAccountChoices = computed(() =>
  ledger.debtAccounts.map((acc) => ({
    value: acc.name,
    label: `${acc.name} · ${acc.currency}`,
    icon: acc.path,
    group: acc.category,
  }))
);

const categoryList = computed(() =>
  ledger.getCategoriesForBook(form.book || ledger.currentBook).filter((c) => c.type === form.type)
);

const categoryChoices = computed(() =>
  categoryList.value.map((c) => ({ value: c.name, label: c.name, icon: c.icon }))
);

const subCategoryChoices = computed(() => {
  const cat = categoryList.value.find((c) => c.name === form.category);
  return (cat?.subCategories ?? []).map((s) => ({ value: s.name, label: s.name, icon: s.icon }));
});

function syncCategoryDefaults() {
  if (form.type === 2 || form.type === 3) {
    form.category = form.type === 2 ? "转账" : "还款";
    form.subCategory = "";
    form.icon = form.type === 2 ? "#icon-zhuanzhang" : "#icon-duizhangdan";
    return;
  }
  const first = categoryList.value[0];
  form.category = first?.name ?? "";
  form.subCategory = first?.subCategories[0]?.name ?? "";
  form.icon = first?.subCategories[0]?.icon ?? first?.icon ?? "#icon-duizhangdan";
}

function onCategoryChange(name: string) {
  form.category = name;
  const cat = categoryList.value.find((c) => c.name === name);
  form.subCategory = cat?.subCategories[0]?.name ?? "";
  form.icon = cat?.subCategories[0]?.icon ?? cat?.icon ?? "#icon-duizhangdan";
}

function onSubCategoryChange(name: string) {
  form.subCategory = name;
  const cat = categoryList.value.find((c) => c.name === form.category);
  const sub = cat?.subCategories.find((s) => s.name === name);
  if (sub?.icon) form.icon = sub.icon;
}

function openCreate() {
  editingId.value = null;
  modalError.value = "";
  form.label = "";
  form.name = "";
  form.type = 0;
  form.book = ledger.currentBook;
  form.amountText = "";
  form.account = allAccountChoices.value[0]?.value ?? "";
  form.toAccount = allAccountChoices.value.find((a) => a.value !== form.account)?.value ?? "";
  form.debtAccount = debtAccountChoices.value[0]?.value ?? "";
  form.remark = "";
  form.reimbursable = false;
  form.excludeFromReports = false;
  syncCategoryDefaults();
  modalOpen.value = true;
}

function openEdit(tpl: QuickTemplate) {
  editingId.value = tpl.id;
  modalError.value = "";
  form.label = tpl.label;
  form.name = tpl.name;
  form.type = tpl.type;
  form.book = tpl.book && ledger.books.includes(tpl.book) ? tpl.book : ledger.currentBook;
  form.category = tpl.category;
  form.subCategory = tpl.subCategory ?? "";
  form.icon = tpl.icon;
  form.amountText = String(tpl.amount);
  form.account = tpl.account;
  form.toAccount = tpl.toAccount ?? allAccountChoices.value.find((a) => a.value !== tpl.account)?.value ?? "";
  form.debtAccount = tpl.debtAccount ?? debtAccountChoices.value[0]?.value ?? "";
  form.remark = tpl.remark ?? "";
  form.reimbursable = Boolean(tpl.reimbursable);
  form.excludeFromReports = Boolean(tpl.excludeFromReports);
  modalOpen.value = true;
}

function saveTemplate() {
  modalError.value = "";
  const label = form.label.trim();
  const amount = Number(form.amountText);
  if (!label) {
    modalError.value = "请填写模板名称。";
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12) {
    modalError.value = "请填写有效的模板金额。";
    return;
  }
  if (!form.account) {
    modalError.value = "请选择默认账户。";
    return;
  }
  if (form.type === 2 && (!form.toAccount || form.toAccount === form.account)) {
    modalError.value = "转账模板请选择不同的转出和转入账户。";
    return;
  }
  if (form.type === 3 && !form.debtAccount) {
    modalError.value = "还款模板请选择要偿还的负债账户。";
    return;
  }

  const payload: Omit<QuickTemplate, "id"> = {
    label,
    name: form.name.trim() || label,
    type: form.type,
    book: form.book,
    category: form.type === 2 ? "转账" : form.type === 3 ? "还款" : (form.category || "未分类"),
    subCategory: form.type === 2 || form.type === 3 ? "" : form.subCategory,
    icon: form.type === 2 ? "#icon-zhuanzhang" : form.type === 3 ? "#icon-duizhangdan" : form.icon,
    amount,
    account: form.account,
    ...(form.type === 2 ? { toAccount: form.toAccount } : {}),
    ...(form.type === 3 ? { debtAccount: form.debtAccount } : {}),
    ...(form.remark.trim() ? { remark: form.remark.trim() } : {}),
    ...(form.type === 0 && form.reimbursable ? { reimbursable: true } : {}),
    ...(form.excludeFromReports ? { excludeFromReports: true } : {}),
  };

  const ok = editingId.value
    ? ledger.updateTemplate(editingId.value, payload)
    : ledger.addTemplate(payload);
  if (!ok) {
    modalError.value = "无法保存模板，请核对各项配置。";
    return;
  }
  notice.value = editingId.value ? `已更新快捷模板「${label}」` : `已新增快捷模板「${label}」`;
  modalOpen.value = false;
}

function useTemplate(tpl: QuickTemplate) {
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
    remark: tpl.remark || "",
  });
}

function removeTemplate(tpl: QuickTemplate) {
  if (ledger.deleteTemplate(tpl.id)) {
    notice.value = `已删除快捷模板「${tpl.label}」`;
  }
}
</script>

<template>
  <WalletPanel
    title="自定义快捷记账模板"
    :subtitle="`共 ${ledger.templates.length} 个模板 · 实时同步到顶栏「模板」下拉与首页快捷胶囊`"
  >
    <template #actions>
      <button type="button" class="ht-btn wallet-primary" @click="openCreate">
        <Plus theme="outline" size="13" :stroke-width="3.5" />
        <span style="margin-left: 4px">新增模板</span>
      </button>
    </template>

    <p v-if="notice" class="tpl-notice" role="status">{{ notice }}</p>

    <ul v-if="ledger.templates.length" class="ht-list">
      <li v-for="(tpl, idx) in ledger.templates" :key="tpl.id" class="ht-row tpl-row">
        <div class="ht-row__identity">
          <span class="ht-icon-box" :class="`ht-icon-box--${toneMap[tpl.type]}`">
            <CategoryIcon :icon="tpl.icon" :tone="toneMap[tpl.type]" :size="18" />
          </span>
          <div>
            <div class="ht-row__title">
              {{ tpl.label }}
              <span class="tpl-chip">{{ typeLabels[tpl.type] }}</span>
              <span v-if="tpl.book" class="tpl-chip">{{ tpl.book }}</span>
              <span v-if="tpl.reimbursable" class="tpl-chip tpl-chip--accent">待报销</span>
            </div>
            <div class="ht-row__sub">
              {{ tpl.account }}
              <template v-if="tpl.toAccount"> → {{ tpl.toAccount }}</template>
              <template v-else-if="tpl.debtAccount"> → 还 {{ tpl.debtAccount }}</template>
              <template v-else-if="tpl.subCategory"> · {{ tpl.category }} / {{ tpl.subCategory }}</template>
              <template v-if="tpl.remark"> · {{ tpl.remark }}</template>
            </div>
          </div>
        </div>

        <div class="tpl-right">
          <strong class="tpl-amt tnum" :class="`tone-${toneMap[tpl.type]}`">
            {{ tpl.type === 1 ? "+" : tpl.type === 0 ? "-" : "" }}{{ ledger.formatCurrency(tpl.amount, ledger.getAccountCurrency(tpl.account)) }}
          </strong>
          <div class="tpl-actions">
            <button type="button" class="ht-btn" @click="useTemplate(tpl)">试记</button>
            <button type="button" class="ht-btn" :disabled="idx === 0" title="上移" @click="ledger.moveTemplate(tpl.id, -1)">上移</button>
            <button type="button" class="ht-btn" :disabled="idx === ledger.templates.length - 1" title="下移" @click="ledger.moveTemplate(tpl.id, 1)">下移</button>
            <button type="button" class="ht-btn" :aria-label="`编辑 ${tpl.label}`" @click="openEdit(tpl)">
              <Edit theme="outline" size="13" :stroke-width="3.2" />
            </button>
            <button type="button" class="ht-btn" :aria-label="`删除 ${tpl.label}`" @click="removeTemplate(tpl)">
              <Delete theme="outline" size="13" :stroke-width="3.2" />
            </button>
          </div>
        </div>
      </li>
    </ul>
    <p v-else class="ht-empty">
      还没有配置快捷模板。点击右上角「新增模板」，或在「记一笔」弹窗底部点击「存为模板」快速收藏常用账单。
    </p>

    <WalletDialog v-if="modalOpen" :title="editingId ? '编辑快捷模板' : '新增快捷模板'" @dismiss="modalOpen = false">
      <form class="wallet-fields" @submit.prevent="saveTemplate">
        <label>
          模板简称（显示在快捷胶囊与菜单中）
          <input v-model="form.label" type="text" maxlength="20" placeholder="例如：日常咖啡、地铁通勤、房租定存" />
        </label>

        <div class="tpl-two-col">
          <WalletChoice
            :model-value="String(form.type)"
            label="交易类型"
            :choices="typeChoices"
            @update:model-value="form.type = Number($event) as RecordType; syncCategoryDefaults()"
          />
          <WalletChoice
            v-model="form.book"
            label="默认账本"
            :choices="bookChoices"
            @update:model-value="syncCategoryDefaults()"
          />
        </div>

        <label>
          预设金额（{{ form.account ? ledger.getAccountCurrency(form.account) : ledger.baseCurrency }}）
          <input v-model="form.amountText" type="number" inputmode="decimal" step="0.01" min="0.01" class="tnum" placeholder="0.00" />
        </label>

        <div v-if="form.type === 0 || form.type === 1" class="tpl-two-col">
          <WalletChoice
            :model-value="form.category"
            label="一级分类"
            :choices="categoryChoices"
            @update:model-value="onCategoryChange"
          />
          <WalletChoice
            :model-value="form.subCategory"
            label="二级分类"
            :choices="subCategoryChoices"
            @update:model-value="onSubCategoryChange"
          />
        </div>

        <WalletChoice
          v-model="form.account"
          :label="form.type === 2 ? '转出账户' : form.type === 3 ? '付款账户' : '默认账户'"
          :choices="allAccountChoices"
          account-icons
        />

        <WalletChoice
          v-if="form.type === 2"
          v-model="form.toAccount"
          label="转入账户"
          :choices="allAccountChoices"
          account-icons
        />

        <WalletChoice
          v-if="form.type === 3"
          v-model="form.debtAccount"
          label="偿还欠款账户"
          :choices="debtAccountChoices"
          account-icons
        />

        <label>
          账单标题（留空则与模板简称一致）
          <input v-model="form.name" type="text" maxlength="30" placeholder="例如：冰美式、工作日午餐" />
        </label>

        <label>
          默认备注（选填）
          <input v-model="form.remark" type="text" maxlength="60" placeholder="例如：公司楼下咖啡店" />
        </label>

        <div v-if="form.type === 0 || form.type === 1" class="tpl-flags">
          <label v-if="form.type === 0" class="tpl-flag">
            <input v-model="form.reimbursable" type="checkbox" />
            <span>默认标记为待报销</span>
          </label>
          <label class="tpl-flag">
            <input v-model="form.excludeFromReports" type="checkbox" />
            <span>默认不计入收支统计</span>
          </label>
        </div>

        <p v-if="modalError" class="wallet-dialog-error" role="alert">{{ modalError }}</p>
        <div class="wallet-dialog-actions">
          <button type="button" class="ht-btn" @click="modalOpen = false">取消</button>
          <button type="submit" class="ht-btn wallet-primary">{{ editingId ? "保存修改" : "创建模板" }}</button>
        </div>
      </form>
    </WalletDialog>
  </WalletPanel>
</template>

<style scoped lang="scss">
.tpl-notice {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--ht-money-income-ink);
}

.tpl-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.tpl-chip {
  display: inline-flex;
  align-items: center;
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  font-size: 11px;
  color: var(--ht-ink-secondary);
  font-weight: 500;

  &--accent {
    background: var(--ht-accent-soft);
    border-color: var(--ht-accent-border);
    color: var(--ht-accent);
  }
}

.tpl-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.tpl-amt {
  font-size: 15px;
}

.tpl-actions {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.tpl-two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.tpl-flags {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.tpl-flag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--ht-ink);
  cursor: pointer;

  input {
    accent-color: var(--ht-accent);
  }
}

.tone-expense { color: var(--ht-money-expense); }
.tone-income { color: var(--ht-money-income-ink); }
.tone-transfer { color: var(--ht-money-transfer); }
.tone-repay { color: var(--ht-money-repay); }
</style>
