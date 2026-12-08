<script setup lang="ts">
import AccountIcon from "@/components/wallet/AccountIcon.vue";
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { isMockMode } from "@/mock";
import { useRoute } from "vue-router";
import {
  BankCard,
  BookOpen,
  CalendarThree,
  Check,
  Close,
  Delete,
  Down,
  Edit,
  Exchange,
  Plus,
  Refresh,
  Remind,
} from "@icon-park/vue-next";
import WalletBackup from "@/views/setting/WalletBackup.vue";
import WalletTemplates from "@/views/setting/WalletTemplates.vue";
import WalletDateField from "@/components/wallet/WalletDateField.vue";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import CategoryIcon from "@/components/wallet/CategoryIcon.vue";
import {
  allAccountIconPresets,
  accountIconGroups,
} from "@/components/wallet/accountIcons";
import {
  allCategoryIconPresets,
  categoryIconGroups,
} from "@/components/wallet/categoryIcons";
import {
  tagColorPresets,
  useLedgerStore,
  type AccountCategory,
  type AssetAccount,
  type BookMeta,
  type CategoryMeta,
  type CurrencyCode,
  type DebtAccount,
  type LedgerTag,
  type PayableAccountType,
  type ReceivableAccountType,
  type SubCategoryMeta,
} from "@/store/ledger";

const ledger = useLedgerStore();
const route = useRoute();

type SettingTab = "general" | "books" | "categories" | "accounts" | "templates" | "tags" | "rates";
const settingTabs: { key: SettingTab; label: string }[] = [
  { key: "general", label: "基础偏好" },
  { key: "books", label: "账本管理" },
  { key: "categories", label: "分类管理" },
  { key: "accounts", label: "账户设置" },
  { key: "templates", label: "快捷模板" },
  { key: "tags", label: "标签管理" },
  { key: "rates", label: "汇率管理" },
];
const activeTab = ref<SettingTab>("general");

watch(
  () => route.query.tab,
  (tab) => {
    activeTab.value = typeof tab === "string" && settingTabs.some((t) => t.key === tab)
      ? tab as SettingTab
      : "general";
  },
  { immediate: true }
);

type DropdownKey =
  | "prefBook"
  | "prefCurrency"
  | "prefWeek"
  | "bookFormCurrency"
  | "catBook"
  | "accFormCurrency"
  | "rateFrom"
  | "rateTo"
  | null;
const activeDropdown = ref<DropdownKey>(null);

const prefBookRef = ref<HTMLElement | null>(null);
const prefCurrencyRef = ref<HTMLElement | null>(null);
const prefWeekRef = ref<HTMLElement | null>(null);
const bookFormCurrencyRef = ref<HTMLElement | null>(null);
const catBookRef = ref<HTMLElement | null>(null);
const accFormCurrencyRef = ref<HTMLElement | null>(null);
const rateFromRef = ref<HTMLElement | null>(null);
const rateToRef = ref<HTMLElement | null>(null);

const weekStartOptions = [
  { value: "周一", label: "周一", sub: "符合中国日常习惯" },
  { value: "周日", label: "周日", sub: "传统日历排列" },
] as const;

const selectedCurrencyMeta = computed(
  () =>
    ledger.exchangeRates.find((item) => item.code === ledger.baseCurrency) ||
    ledger.exchangeRates[0]
);

const week = ["一", "二", "三", "四", "五", "六", "日"];
const weekLabels = computed(() =>
  ledger.weekStart === "周一" ? week : ["日", ...week.slice(0, 6)]
);

function formatSample(amountInCny: number) {
  const converted = ledger.convertAmount(amountInCny, "CNY", ledger.baseCurrency);
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: ledger.baseCurrency,
    maximumFractionDigits: ledger.baseCurrency === "JPY" ? 0 : 2,
  }).format(converted);
}

const previewRows = computed(() => [
  { label: "支出示例", text: `-${formatSample(128.5)}`, cls: "amt-expense" },
  { label: "收入示例", text: `+${formatSample(3200)}`, cls: "amt-income" },
  { label: "转账示例", text: formatSample(1314), cls: "amt-transfer" },
  { label: "还款示例", text: formatSample(2480), cls: "amt-repay" },
]);

function toggleDropdown(key: Exclude<DropdownKey, null>) {
  activeDropdown.value = activeDropdown.value === key ? null : key;
}

function selectPrefBook(bookName: string) {
  ledger.currentBook = bookName;
  activeDropdown.value = null;
}

function selectPrefCurrency(code: CurrencyCode) {
  ledger.baseCurrency = code;
  activeDropdown.value = null;
}

function selectWeekStart(val: (typeof weekStartOptions)[number]["value"]) {
  ledger.weekStart = val;
  activeDropdown.value = null;
}

/* ── 账本管理 ── */
const editingBookTarget = ref<string | null>(null);
const bookNotice = ref("");
const bookForm = reactive({
  name: "",
  description: "",
  currency: "CNY" as CurrencyCode,
});

function getBookCategoryStats(bookName: string) {
  const list = ledger.getCategoriesForBook(bookName);
  const expenseCount = list.filter((c) => c.type === 0).length;
  const incomeCount = list.filter((c) => c.type === 1).length;
  const subCount = list
    .filter((c) => c.type === 0 || c.type === 1)
    .reduce((sum, c) => sum + c.subCategories.length, 0);
  return { expenseCount, incomeCount, subCount };
}

function startCreateBook() {
  editingBookTarget.value = null;
  bookForm.name = "";
  bookForm.description = "";
  bookForm.currency = ledger.baseCurrency;
  bookNotice.value = "";
}

function startEditBook(book: BookMeta) {
  editingBookTarget.value = book.name;
  bookForm.name = book.name;
  bookForm.description = book.description;
  bookForm.currency = book.currency;
  bookNotice.value = "";
}

function submitBookForm() {
  const name = bookForm.name.trim();
  if (!name) {
    bookNotice.value = "请输入账本名称";
    return;
  }

  if (editingBookTarget.value) {
    const oldName = editingBookTarget.value;
    const ok = ledger.updateBook(oldName, {
      name,
      description: bookForm.description,
      currency: bookForm.currency,
    });
    if (!ok) {
      bookNotice.value = "已存在同名账本，请更换名称";
      return;
    }
    if (selectedCategoryBook.value === oldName) {
      selectedCategoryBook.value = name;
    }
    startCreateBook();
    bookNotice.value = `已更新账本「${name}」`;
  } else {
    const ok = ledger.createBook({
      name,
      description: bookForm.description,
      currency: bookForm.currency,
    });
    if (!ok) {
      bookNotice.value = "账本名称重复或无效";
      return;
    }
    startCreateBook();
    bookNotice.value = `已创建账本「${name}」，并初始化默认一二级分类`;
  }
}

function removeBook(name: string) {
  if (ledger.bookList.length <= 1) return;
  if (ledger.transactions.some(tx => (tx.book || "默认账本") === name) || ledger.periodicRules.some(rule => rule.book === name)) {
    bookNotice.value = "请先处理此账本的流水和周期规则。";
    return;
  }
  const ok = ledger.deleteBook(name);
  if (ok) {
    if (selectedCategoryBook.value === name) {
      selectedCategoryBook.value = ledger.currentBook;
    }
    if (editingBookTarget.value === name) {
      startCreateBook();
    }
    bookNotice.value = `已移除账本「${name}」`;
  }
}

function jumpToBookCategories(bookName: string) {
  selectedCategoryBook.value = bookName;
  activeTab.value = "categories";
  activeDropdown.value = null;
}

/* ── 分类管理（分账本 + 一二级联动 + 弹窗配置） ── */
const selectedCategoryBook = ref(ledger.currentBook);
const categoryType = ref<0 | 1>(0);
const selectedParentName = ref("");
const categoryNotice = ref("");

type CategoryModalMode = "create-parent" | "edit-parent" | "create-sub" | "edit-sub";
const categoryModal = reactive<{
  open: boolean;
  mode: CategoryModalMode;
  oldName: string;
  name: string;
  icon: string;
  iconGroup: string;
  error: string;
}>({
  open: false,
  mode: "create-parent",
  oldName: "",
  name: "",
  icon: "#icon-canyin",
  iconGroup: "全部",
  error: "",
});

const categoryModalTitle = computed(() => {
  const map: Record<CategoryModalMode, string> = {
    "create-parent": "新增一级分类",
    "edit-parent": "编辑一级分类",
    "create-sub": "新增二级分类",
    "edit-sub": "编辑二级分类",
  };
  return map[categoryModal.mode];
});

const categoryModalSubtitle = computed(() => {
  const typeLabel = categoryType.value === 0 ? "支出分类" : "收入分类";
  if (categoryModal.mode === "create-sub" || categoryModal.mode === "edit-sub") {
    return `${selectedCategoryBook.value} · ${typeLabel} · ${activeParentMeta.value?.name || ""}`;
  }
  return `${selectedCategoryBook.value} · ${typeLabel}`;
});

const filteredIconGroups = computed(() =>
  categoryModal.iconGroup === "全部"
    ? categoryIconGroups
    : categoryIconGroups.filter((g) => g.group === categoryModal.iconGroup)
);

const selectedIconLabel = computed(
  () => allCategoryIconPresets.find((p) => p.icon === categoryModal.icon)?.label || "分类图标"
);

const bookCategories = computed(() =>
  ledger
    .getCategoriesForBook(selectedCategoryBook.value)
    .filter((item) => item.type === categoryType.value)
);

const activeParentMeta = computed(
  () =>
    bookCategories.value.find((c) => c.name === selectedParentName.value) ||
    bookCategories.value[0] ||
    null
);

watch(
  [() => selectedCategoryBook.value, () => categoryType.value, () => bookCategories.value.length],
  () => {
    const list = bookCategories.value;
    if (!list.some((c) => c.name === selectedParentName.value)) {
      selectedParentName.value = list[0]?.name || "";
    }
  },
  { immediate: true }
);

function selectCategoryBook(bookName: string) {
  selectedCategoryBook.value = bookName;
  activeDropdown.value = null;
  categoryNotice.value = "";
}

function switchCategoryType(type: 0 | 1) {
  categoryType.value = type;
  categoryNotice.value = "";
}

function openCreateParentModal() {
  categoryModal.mode = "create-parent";
  categoryModal.oldName = "";
  categoryModal.name = "";
  categoryModal.icon = categoryType.value === 0 ? "#icon-canyin" : "#icon-chongqianbao";
  categoryModal.iconGroup = "全部";
  categoryModal.error = "";
  categoryModal.open = true;
}

function openEditParentModal(cat: CategoryMeta) {
  categoryModal.mode = "edit-parent";
  categoryModal.oldName = cat.name;
  categoryModal.name = cat.name;
  categoryModal.icon = cat.icon;
  categoryModal.iconGroup = "全部";
  categoryModal.error = "";
  categoryModal.open = true;
}

function openCreateSubModal() {
  if (!activeParentMeta.value) return;
  categoryModal.mode = "create-sub";
  categoryModal.oldName = "";
  categoryModal.name = "";
  categoryModal.icon = activeParentMeta.value.icon;
  categoryModal.iconGroup = "全部";
  categoryModal.error = "";
  categoryModal.open = true;
}

function openEditSubModal(sub: SubCategoryMeta) {
  categoryModal.mode = "edit-sub";
  categoryModal.oldName = sub.name;
  categoryModal.name = sub.name;
  categoryModal.icon = sub.icon;
  categoryModal.iconGroup = "全部";
  categoryModal.error = "";
  categoryModal.open = true;
}

function closeCategoryModal() {
  categoryModal.open = false;
  categoryModal.error = "";
}

function submitCategoryModal() {
  const cleanName = categoryModal.name.trim();
  if (!cleanName) {
    categoryModal.error = "请输入分类名称";
    return;
  }

  if (categoryModal.mode === "create-parent") {
    const ok = ledger.addCategory(selectedCategoryBook.value, {
      name: cleanName,
      icon: categoryModal.icon,
      type: categoryType.value,
      subCategories: [{ name: `默认${cleanName}`, icon: categoryModal.icon }],
    });
    if (!ok) {
      categoryModal.error = `一级分类「${cleanName}」已存在`;
      return;
    }
    selectedParentName.value = cleanName;
    categoryNotice.value = `已在「${selectedCategoryBook.value}」新增一级分类「${cleanName}」`;
    closeCategoryModal();
    return;
  }

  if (categoryModal.mode === "edit-parent") {
    const ok = ledger.updateCategory(selectedCategoryBook.value, categoryType.value, categoryModal.oldName, {
      name: cleanName,
      icon: categoryModal.icon,
    });
    if (!ok) {
      categoryModal.error = "分类名称已存在或无效";
      return;
    }
    if (selectedParentName.value === categoryModal.oldName) {
      selectedParentName.value = cleanName;
    }
    categoryNotice.value = `已更新一级分类「${cleanName}」`;
    closeCategoryModal();
    return;
  }

  if (!activeParentMeta.value) return;

  if (categoryModal.mode === "create-sub") {
    const ok = ledger.addSubCategory(
      selectedCategoryBook.value,
      categoryType.value,
      activeParentMeta.value.name,
      { name: cleanName, icon: categoryModal.icon }
    );
    if (!ok) {
      categoryModal.error = `二级分类「${cleanName}」已存在`;
      return;
    }
    categoryNotice.value = `已添加二级分类「${cleanName}」`;
    closeCategoryModal();
    return;
  }

  const ok = ledger.updateSubCategory(
    selectedCategoryBook.value,
    categoryType.value,
    activeParentMeta.value.name,
    categoryModal.oldName,
    { name: cleanName, icon: categoryModal.icon }
  );
  if (!ok) {
    categoryModal.error = "二级分类名称重复或无效";
    return;
  }
  categoryNotice.value = `已更新二级分类「${cleanName}」`;
  closeCategoryModal();
}

function handleDeleteParent(name: string) {
  const ok = ledger.deleteCategory(selectedCategoryBook.value, categoryType.value, name);
  if (!ok) {
    categoryNotice.value = "至少保留一个一级分类；若该分类仍有流水，请先迁移流水后再删除。";
    return;
  }
  if (selectedParentName.value === name) {
    selectedParentName.value = bookCategories.value[0]?.name || "";
  }
  categoryNotice.value = `已删除一级分类「${name}」（关联预算已同步移除）`;
}

function handleDeleteSub(subName: string) {
  if (!activeParentMeta.value) return;
  const ok = ledger.deleteSubCategory(
    selectedCategoryBook.value,
    categoryType.value,
    activeParentMeta.value.name,
    subName
  );
  if (!ok) {
    categoryNotice.value = "每个一级分类下至少保留一个二级分类；若该二级分类仍有流水，请先迁移流水后再删除。";
    return;
  }
  categoryNotice.value = `已删除二级分类「${subName}」`;
}

/* ── 账户设置（四类账户与主货币配置） ── */
const notificationNotice = ref("");
async function toggleDesktopReminders() {
  notificationNotice.value = "";
  if (ledger.desktopReminders) {
    ledger.desktopReminders = false;
    return;
  }
  if (!("Notification" in window)) {
    notificationNotice.value = "此浏览器不支持桌面通知。";
    return;
  }
  try {
    if (await Notification.requestPermission() === "granted") ledger.desktopReminders = true;
    else notificationNotice.value = "如需启用，请在浏览器的站点设置中允许通知。";
  } catch {
    notificationNotice.value = "浏览器未能启用桌面通知。";
  }
}

const accountFilter = ref<"全部" | AccountCategory>("全部");
const openAccCurrencyId = ref<string | null>(null);
const accRowRefs = new Map<string, HTMLElement>();
const accountNotice = ref("");
const editingAccount = ref<{ id: string; group: "asset" | "debt" } | null>(null);
const receivableTypeOptions: readonly ReceivableAccountType[] = ["借出", "押金", "代垫", "应收款"];
const payableTypeOptions: readonly PayableAccountType[] = ["借入", "应付款"];
const accountForm = reactive({
  category: "资金账户" as AccountCategory,
  type: "储蓄卡" as AssetAccount["type"] | DebtAccount["type"],
  counterpartySide: "receivable" as "receivable" | "payable",
  name: "",
  remark: "",
  currency: "CNY" as CurrencyCode,
  path: "#icon-zhaoshangyinhang",
  balanceText: "",
  repayDay: "",
  creditLimitText: "",
  dueDate: "",
});

function accountBaseBalance(balance: number, currency: CurrencyCode) {
  const converted = ledger.convertAmount(balance, currency, ledger.baseCurrency);
  return Number.isFinite(converted) ? converted : 0;
}

const allManageAccounts = computed(() => [
  ...ledger.accounts.map((acc) => ({
    id: acc.id,
    group: "asset" as const,
    category: acc.category as AccountCategory,
    typeLabel: acc.type,
    name: acc.name,
    remark: acc.remark,
    path: acc.path,
    currency: acc.currency,
    balance: acc.balance,
    repayDay: undefined as number | undefined,
    creditLimit: undefined as number | undefined,
    dueDate: acc.dueDate,
    baseBalance: accountBaseBalance(acc.balance, acc.currency),
  })),
  ...ledger.debtAccounts.map((debt) => ({
    id: debt.id,
    group: "debt" as const,
    category: debt.category as AccountCategory,
    typeLabel: debt.type || (debt.category === "信用账户" ? "信用负债" : "借入"),
    name: debt.name,
    remark: debt.remark,
    path: debt.path,
    currency: debt.currency,
    balance: debt.balance,
    repayDay: debt.repayDay,
    creditLimit: debt.creditLimit,
    dueDate: debt.dueDate,
    baseBalance: accountBaseBalance(debt.balance, debt.currency),
  })),
]);

const visibleManageAccounts = computed(() =>
  allManageAccounts.value.filter(
    (item) => accountFilter.value === "全部" || item.category === accountFilter.value
  )
);

function setAccRowWrapRef(id: string, el: unknown) {
  if (el instanceof HTMLElement) {
    accRowRefs.set(id, el);
  } else {
    accRowRefs.delete(id);
  }
}

function toggleAccRowCurrency(id: string) {
  activeDropdown.value = null;
  openAccCurrencyId.value = openAccCurrencyId.value === id ? null : id;
}

function pickAccRowCurrency(group: "asset" | "debt", id: string, code: CurrencyCode) {
  openAccCurrencyId.value = null;
  if (!ledger.updateAccountCurrency(group, id, code)) {
    accountNotice.value = ledger.getAccountCurrencyChangeError(id, code);
    return;
  }
  if (editingAccount.value?.id === id) {
    accountForm.currency = code;
  }
  accountNotice.value = `已切换账户主货币为 ${code}`;
}

const accountModal = reactive({
  open: false,
  error: "",
  iconGroup: "全部",
});

const defaultIconByCategory: Record<AccountCategory, string> = {
  资金账户: "#icon-zhaoshangyinhang",
  信用账户: "#acc-creditcard",
  充值账户: "#acc-metrocard",
  理财账户: "#acc-stock",
  应收应付: "#acc-person",
};

const filteredAccountIconGroups = computed(() =>
  accountModal.iconGroup === "全部"
    ? accountIconGroups
    : accountIconGroups.filter((g) => g.group === accountModal.iconGroup)
);

const selectedAccountIconLabel = computed(
  () => allAccountIconPresets.find((p) => p.icon === accountForm.path)?.label || "账户图标"
);

function selectModalAccountCategory(cat: AccountCategory) {
  const prevDefault = defaultIconByCategory[accountForm.category];
  accountForm.category = cat;
  if (cat === "应收应付") {
    accountForm.counterpartySide = editingAccount.value?.group === "debt" ? "payable" : "receivable";
    accountForm.type = accountForm.counterpartySide === "payable" ? "借入" : "借出";
    accountModal.iconGroup = "应收应付往来";
  } else if (cat === "资金账户") {
    accountForm.type = "储蓄卡";
  }
  if (!editingAccount.value && (accountForm.path === prevDefault || !accountForm.path)) {
    accountForm.path = defaultIconByCategory[cat];
  }
}

function selectCounterpartyType(side: "receivable" | "payable", type: ReceivableAccountType | PayableAccountType) {
  accountForm.counterpartySide = side;
  accountForm.type = type;
  if (!editingAccount.value) {
    if (type === "押金") accountForm.path = "#acc-deposit-shield";
    else if (type === "代垫") accountForm.path = "#acc-reimburse";
    else accountForm.path = "#acc-person";
  }
}

function openCreateAccountModal() {
  startCreateAccount();
  accountModal.error = "";
  accountModal.iconGroup = "全部";
  accountModal.open = true;
}

function closeAccountModal() {
  accountModal.open = false;
  accountModal.error = "";
  if (activeDropdown.value === "accFormCurrency") {
    activeDropdown.value = null;
  }
  editingAccount.value = null;
}

function startCreateAccount() {
  editingAccount.value = null;
  accountForm.category = "资金账户";
  accountForm.type = "储蓄卡";
  accountForm.counterpartySide = "receivable";
  accountForm.name = "";
  accountForm.remark = "";
  accountForm.currency = ledger.baseCurrency;
  accountForm.path = "#icon-zhaoshangyinhang";
  accountForm.balanceText = "";
  accountForm.repayDay = "";
  accountForm.creditLimitText = "";
  accountForm.dueDate = "";
}

function startEditAccount(item: (typeof allManageAccounts.value)[number]) {
  editingAccount.value = { id: item.id, group: item.group };
  accountForm.category = item.category;
  accountForm.counterpartySide = item.group === "debt" ? "payable" : "receivable";
  if (item.category === "资金账户") {
    accountForm.type = item.typeLabel === "电子钱包" ? "电子钱包" : "储蓄卡";
  } else {
    accountForm.type = item.typeLabel as AssetAccount["type"] | DebtAccount["type"];
  }
  accountForm.name = item.name;
  accountForm.remark = item.remark;
  accountForm.currency = item.currency;
  accountForm.path = item.path;
  accountForm.repayDay = item.repayDay ? String(item.repayDay) : "";
  accountForm.creditLimitText = item.creditLimit ? String(item.creditLimit) : "";
  accountForm.dueDate = item.dueDate || "";
  accountNotice.value = "";
  accountModal.error = "";
  accountModal.iconGroup = item.category === "应收应付" ? "应收应付往来" : "全部";
  accountModal.open = true;
}

function submitAccountForm() {
  const cleanName = accountForm.name.trim();
  if (!cleanName) {
    accountModal.error = accountForm.category === "应收应付" ? "请输入往来主体名称（如张三、XX租赁）" : "请输入账户名称";
    return;
  }

  const repayDay = accountForm.category === "信用账户" && accountForm.repayDay !== ""
    ? Number(accountForm.repayDay) : undefined;
  if (repayDay !== undefined && (!Number.isInteger(repayDay) || repayDay < 1 || repayDay > 31)) {
    accountModal.error = "还款日应在 1 至 31 日之间。";
    return;
  }

  let creditLimit: number | undefined;
  if (accountForm.category === "信用账户" && accountForm.creditLimitText.trim() !== "") {
    const val = Number(accountForm.creditLimitText);
    if (!Number.isFinite(val) || val < 0 || val > 1e12) {
      accountModal.error = "请输入有效的授信额度（留空或填 0 表示不限制）。";
      return;
    }
    creditLimit = val;
  } else if (accountForm.category === "信用账户") {
    creditLimit = 0;
  }

  if (editingAccount.value) {
    const isAsset = editingAccount.value.group === "asset";
    const resolvedType = isAsset
      ? accountForm.category === "资金账户" || accountForm.category === "应收应付"
        ? accountForm.type
        : (accountForm.category as AssetAccount["type"])
      : accountForm.category === "应收应付"
        ? accountForm.type
        : undefined;
    const ok = ledger.updateAccountMeta(editingAccount.value.group, editingAccount.value.id, {
      name: cleanName,
      remark: accountForm.remark,
      currency: accountForm.currency,
      path: accountForm.path,
      category: isAsset && accountForm.category !== "信用账户" ? accountForm.category : undefined,
      repayDay,
      creditLimit,
      dueDate: accountForm.category === "应收应付" ? accountForm.dueDate : undefined,
      type: resolvedType,
    });
    if (!ok) {
      accountModal.error = ledger.getAccountCurrencyChangeError(editingAccount.value.id, accountForm.currency) || "已存在同名账户。";
      return;
    }
    accountNotice.value = `已更新账户「${cleanName}（主货币 ${accountForm.currency}）」`;
    closeAccountModal();
  } else {
    const initialBal = Number.parseFloat(accountForm.balanceText || "0");
    const targetGroup: "asset" | "debt" =
      accountForm.category === "信用账户" || (accountForm.category === "应收应付" && accountForm.counterpartySide === "payable")
        ? "debt"
        : "asset";
    const ok = ledger.createAccount({
      group: targetGroup,
      category: accountForm.category,
      type: accountForm.category === "资金账户" || accountForm.category === "应收应付" ? accountForm.type : undefined,
      name: cleanName,
      remark: accountForm.remark,
      currency: accountForm.currency,
      path: accountForm.path,
      balance: Number.isFinite(initialBal) ? initialBal : 0,
      repayDay,
      creditLimit,
      dueDate: accountForm.category === "应收应付" && accountForm.dueDate ? accountForm.dueDate : undefined,
    });
    if (!ok) {
      accountModal.error = "已存在同名账户或名称无效";
      return;
    }
    accountNotice.value = `已新增${accountForm.category}「${cleanName}（${accountForm.currency}）」`;
    closeAccountModal();
  }
}

/* ── 跨账本通用标签管理 ── */
const editingTagId = ref<string | null>(null);
const tagNotice = ref("");
const tagForm = reactive({
  name: "",
  color: tagColorPresets[0].color,
  description: "",
});

function startCreateTag() {
  editingTagId.value = null;
  tagForm.name = "";
  tagForm.color = tagColorPresets[0].color;
  tagForm.description = "";
}

function startEditTag(tag: LedgerTag) {
  editingTagId.value = tag.id;
  tagForm.name = tag.name;
  tagForm.color = tag.color;
  tagForm.description = tag.description || "";
  tagNotice.value = "";
}

function submitTagForm() {
  const cleanName = tagForm.name.trim();
  if (!cleanName) {
    tagNotice.value = "请输入标签名称";
    return;
  }

  if (editingTagId.value) {
    const ok = ledger.updateTag(editingTagId.value, {
      name: cleanName,
      color: tagForm.color,
      description: tagForm.description,
    });
    if (!ok) {
      tagNotice.value = "已存在同名通用标签";
      return;
    }
    tagNotice.value = `已更新通用标签「${cleanName}」`;
    startCreateTag();
  } else {
    const ok = ledger.addTag({
      name: cleanName,
      color: tagForm.color,
      description: tagForm.description,
    });
    if (!ok) {
      tagNotice.value = "标签名称重复或无效";
      return;
    }
    tagNotice.value = `已创建跨账本通用标签「${cleanName}」`;
    startCreateTag();
  }
}

function removeTag(tag: LedgerTag) {
  const ok = ledger.deleteTag(tag.id);
  if (ok) {
    if (editingTagId.value === tag.id) {
      startCreateTag();
    }
    tagNotice.value = `已删除标签「${tag.name}」`;
  }
}

/* ── 汇率管理 ── */
const rateDrafts = reactive<Record<string, string>>({});
const rateNotice = ref("");
const calcAmountText = ref("1000");
const calcFrom = ref<CurrencyCode>(ledger.exchangeRates.some((rate) => rate.code === "JPY") ? "JPY" : "CNY");
const calcTo = ref<CurrencyCode>("CNY");

function syncRateDrafts() {
  for (const item of ledger.exchangeRates) {
    rateDrafts[item.code] = item.source === "Frankfurter"
      ? Number(item.rateToCny.toPrecision(7)).toString()
      : item.rateToCny.toString();
  }
  if (!ledger.exchangeRates.some((rate) => rate.code === calcFrom.value)) calcFrom.value = "CNY";
  if (!ledger.exchangeRates.some((rate) => rate.code === calcTo.value)) calcTo.value = "CNY";
}

watch(
  () => ledger.exchangeRates,
  () => {
    syncRateDrafts();
  },
  { immediate: true, deep: true }
);

function saveRate(code: CurrencyCode) {
  if (code === "CNY") return;
  const parsed = Number(rateDrafts[code]);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 1e6) {
    rateNotice.value = `请输入有效的 ${code} 汇率（需大于 0）`;
    syncRateDrafts();
    return;
  }
  const ok = ledger.updateExchangeRate(code, parsed);
  if (ok) {
    rateNotice.value = `已校准 1 ${code} = ${parsed} CNY`;
  }
}

const newRateCode = ref("");
const newRateValue = ref("");
function addRate() {
  const code = newRateCode.value.trim().toUpperCase();
  const value = Number(newRateValue.value);
  if (!/^[A-Z]{3}$/.test(code) || code === "CNY" ||
    !Number.isFinite(value) || value <= 0 || value > 1e6) {
    rateNotice.value = "请输入 3 位大写币种代码和大于 0 的汇率。";
    return;
  }
  if (!ledger.updateExchangeRate(code, value)) {
    rateNotice.value = "该币种或汇率无效。";
    return;
  }
  rateNotice.value = `已添加/校准 1 ${code} = ${value} CNY`;
  newRateCode.value = "";
  newRateValue.value = "";
}

function handleResetRates() {
  ledger.resetExchangeRates();
  syncRateDrafts();
  rateNotice.value = "已清除手动校准。";
}

const rateDateTime = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai", dateStyle: "short", timeStyle: "short",
});
function formatRateDate(value: string) {
  return value.includes("T") ? rateDateTime.format(new Date(value)) : value;
}

async function syncRates() {
  rateNotice.value = "";
  try {
    rateNotice.value = await ledger.syncMarketRates() ? "参考汇率已同步。" : "汇率暂不可用，请稍后重试。";
  } catch (error) {
    rateNotice.value = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
      || "汇率同步失败，请稍后重试。";
  }
}

const resetDialog = ref<HTMLDialogElement | null>(null);
const resetNotice = ref("");
const resetError = ref("");
const resetText = ref("");
const resetBackups = ref(false);
const backupPanelKey = ref(0);

function openResetDialog() {
  resetNotice.value = "";
  resetError.value = "";
  resetText.value = "";
  resetBackups.value = false;
  resetDialog.value?.showModal();
}

async function confirmReset() {
  if (resetText.value !== "重置" || ledger.resettingWallet) return;
  resetError.value = "";
  try {
    if (await ledger.resetWallet(resetBackups.value)) {
      backupPanelKey.value++;
      resetDialog.value?.close();
      resetNotice.value = resetBackups.value ? "数据已重置，本地备份已清除。" : "数据已重置，可以开始重新记账。";
    }
  } catch (error) {
    resetError.value = (error as Error).message;
    if (ledger.walletConflict) {
      resetDialog.value?.close();
      void ledger.loadWallet();
      resetNotice.value = "数据已更新，请重新确认重置。";
    }
  }
}

function swapCalcCurrencies() {
  const prev = calcFrom.value;
  calcFrom.value = calcTo.value;
  calcTo.value = prev;
}

const calcResult = computed(() => {
  const num = Number.parseFloat(calcAmountText.value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return ledger.convertAmount(num, calcFrom.value, calcTo.value);
});

const calcCrossRate = computed(() => ledger.convertAmount(1, calcFrom.value, calcTo.value));

const calcTargetMeta = computed(
  () => ledger.exchangeRates.find((r) => r.code === calcTo.value) || ledger.exchangeRates[0]
);

const calcSourceMeta = computed(
  () => ledger.exchangeRates.find((r) => r.code === calcFrom.value) || ledger.exchangeRates[0]
);

function formatCalcNumber(val: number, code: CurrencyCode) {
  return val.toLocaleString("zh-CN", {
    minimumFractionDigits: code === "JPY" ? 0 : 2,
    maximumFractionDigits: code === "JPY" ? 0 : 2,
  });
}

function getCurrencyLabel(code: CurrencyCode) {
  const found = ledger.exchangeRates.find((r) => r.code === code);
  return found ? `${found.name}（${found.code}）` : code;
}

/* ── 全局下拉关闭与快捷键 ── */
function handleDocumentClick(event: MouseEvent) {
  const target = event.target as Node;
  if (openAccCurrencyId.value) {
    const accWrap = accRowRefs.get(openAccCurrencyId.value);
    if (accWrap && !accWrap.contains(target)) {
      openAccCurrencyId.value = null;
    }
  }
  if (!activeDropdown.value) return;
  const refMap: Record<Exclude<DropdownKey, null>, typeof prefBookRef> = {
    prefBook: prefBookRef,
    prefCurrency: prefCurrencyRef,
    prefWeek: prefWeekRef,
    bookFormCurrency: bookFormCurrencyRef,
    catBook: catBookRef,
    accFormCurrency: accFormCurrencyRef,
    rateFrom: rateFromRef,
    rateTo: rateToRef,
  };
  const wrap = refMap[activeDropdown.value]?.value;
  if (wrap && !wrap.contains(target)) {
    activeDropdown.value = null;
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  if (activeDropdown.value) {
    activeDropdown.value = null;
    return;
  }
  if (categoryModal.open) {
    closeCategoryModal();
    return;
  }
  if (accountModal.open) {
    closeAccountModal();
    return;
  }
  if (openAccCurrencyId.value) {
    openAccCurrencyId.value = null;
    return;
  }
}

onMounted(() => {
  document.addEventListener("click", handleDocumentClick);
  window.addEventListener("keydown", handleKeydown);
});

onUnmounted(() => {
  document.removeEventListener("click", handleDocumentClick);
  window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <WalletPage
    title="设置"
    description="管理默认偏好、独立账本空间、分账本一二级分类与多币种汇率。"
    :scope="`${ledger.currentBook} · ${ledger.baseCurrency}`"
  >
    <template #actions>
      <div class="ht-seg settings-tabs" role="tablist" aria-label="设置分区">
        <button
          v-for="tab in settingTabs"
          :key="tab.key"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.key"
          :class="{ 'is-active': activeTab === tab.key }"
          @click="
            activeTab = tab.key;
            activeDropdown = null;
          "
        >
          {{ tab.label }}
        </button>
      </div>
    </template>

    <!-- 1. 基础偏好 -->
    <div v-if="activeTab === 'general'" class="wallet-grid">
      <div class="wallet-stack">
        <WalletPanel title="账本偏好">
          <div class="settings-fields">
            <!-- 默认账本定制下拉 -->
            <div class="field-group picker-wrap" ref="prefBookRef">
              <span class="field-label">当前默认账本</span>
              <button
                type="button"
                class="picker-trigger"
                :class="{ 'is-open': activeDropdown === 'prefBook' }"
                :aria-expanded="activeDropdown === 'prefBook'"
                aria-haspopup="listbox"
                @click="toggleDropdown('prefBook')"
              >
                <span class="picker-trigger__main">
                  <BookOpen theme="outline" size="15" :stroke-width="3.2" class="picker-icon" />
                  <span>{{ ledger.currentBook }}</span>
                </span>
                <Down
                  theme="outline"
                  size="13"
                  :stroke-width="3.2"
                  class="picker-chevron"
                  :class="{ 'is-rotated': activeDropdown === 'prefBook' }"
                />
              </button>

              <Transition name="picker-pop">
                <div
                  v-if="activeDropdown === 'prefBook'"
                  class="picker-popover"
                  role="listbox"
                  aria-label="选择默认账本"
                >
                  <button
                    v-for="book in ledger.bookList"
                    :key="book.id"
                    type="button"
                    role="option"
                    class="picker-option"
                    :class="{ 'is-selected': ledger.currentBook === book.name }"
                    :aria-selected="ledger.currentBook === book.name"
                    @click="selectPrefBook(book.name)"
                  >
                    <span class="picker-option__main">
                      <span class="picker-option__title">{{ book.name }}</span>
                      <span class="picker-option__sub">{{ book.currency }} · {{ book.description }}</span>
                    </span>
                    <Check
                      v-if="ledger.currentBook === book.name"
                      theme="outline"
                      size="14"
                      :stroke-width="3.5"
                      class="picker-check"
                    />
                  </button>
                </div>
              </Transition>
            </div>

            <!-- 默认显示货币定制下拉 -->
            <div class="field-group picker-wrap" ref="prefCurrencyRef">
              <span class="field-label">默认显示货币</span>
              <button
                type="button"
                class="picker-trigger"
                :class="{ 'is-open': activeDropdown === 'prefCurrency' }"
                :aria-expanded="activeDropdown === 'prefCurrency'"
                aria-haspopup="listbox"
                @click="toggleDropdown('prefCurrency')"
              >
                <span class="picker-trigger__main">
                  <span>{{ selectedCurrencyMeta.name }}（{{ selectedCurrencyMeta.code }}）</span>
                </span>
                <Down
                  theme="outline"
                  size="13"
                  :stroke-width="3.2"
                  class="picker-chevron"
                  :class="{ 'is-rotated': activeDropdown === 'prefCurrency' }"
                />
              </button>

              <Transition name="picker-pop">
                <div
                  v-if="activeDropdown === 'prefCurrency'"
                  class="picker-popover"
                  role="listbox"
                  aria-label="选择默认显示货币"
                >
                  <button
                    v-for="item in ledger.exchangeRates"
                    :key="item.code"
                    type="button"
                    role="option"
                    class="picker-option"
                    :class="{ 'is-selected': ledger.baseCurrency === item.code }"
                    :aria-selected="ledger.baseCurrency === item.code"
                    @click="selectPrefCurrency(item.code)"
                  >
                    <span class="picker-option__main">
                      <span class="picker-option__title">{{ item.name }}（{{ item.code }}）</span>
                      <span class="picker-option__sub tnum">
                        {{ item.symbol }} · 1 {{ item.code }} = {{ item.rateToCny }} CNY
                      </span>
                    </span>
                    <Check
                      v-if="ledger.baseCurrency === item.code"
                      theme="outline"
                      size="14"
                      :stroke-width="3.5"
                      class="picker-check"
                    />
                  </button>
                </div>
              </Transition>
            </div>

            <!-- 每周起始日定制下拉 -->
            <div class="field-group picker-wrap" ref="prefWeekRef">
              <span class="field-label">每周起始日</span>
              <button
                type="button"
                class="picker-trigger"
                :class="{ 'is-open': activeDropdown === 'prefWeek' }"
                :aria-expanded="activeDropdown === 'prefWeek'"
                aria-haspopup="listbox"
                @click="toggleDropdown('prefWeek')"
              >
                <span class="picker-trigger__main">
                  <CalendarThree theme="outline" size="15" :stroke-width="3.2" class="picker-icon" />
                  <span>{{ ledger.weekStart }}</span>
                </span>
                <Down
                  theme="outline"
                  size="13"
                  :stroke-width="3.2"
                  class="picker-chevron"
                  :class="{ 'is-rotated': activeDropdown === 'prefWeek' }"
                />
              </button>

              <Transition name="picker-pop">
                <div
                  v-if="activeDropdown === 'prefWeek'"
                  class="picker-popover"
                  role="listbox"
                  aria-label="选择每周起始日"
                >
                  <button
                    v-for="item in weekStartOptions"
                    :key="item.value"
                    type="button"
                    role="option"
                    class="picker-option"
                    :class="{ 'is-selected': ledger.weekStart === item.value }"
                    :aria-selected="ledger.weekStart === item.value"
                    @click="selectWeekStart(item.value)"
                  >
                    <span class="picker-option__main">
                      <span class="picker-option__title">{{ item.label }}</span>
                      <span class="picker-option__sub">{{ item.sub }}</span>
                    </span>
                    <Check
                      v-if="ledger.weekStart === item.value"
                      theme="outline"
                      size="14"
                      :stroke-width="3.5"
                      class="picker-check"
                    />
                  </button>
                </div>
              </Transition>
            </div>
          </div>
        </WalletPanel>

        <WalletPanel title="提醒偏好">
          <ul class="ht-list">
            <li class="ht-row">
              <div class="ht-row__identity">
                <span class="ht-icon-box ht-icon-box--repay">
                  <CalendarThree theme="outline" size="18" :stroke-width="3.2" style="color: var(--ht-money-repay)" />
                </span>
                <div>
                  <div class="ht-row__title">还款与到期提醒</div>
                  <div class="ht-row__sub">首页显示明日到期、今日到期和逾期的账单</div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                class="ht-switch"
                :class="{ 'is-on': ledger.billReminder }"
                :aria-checked="ledger.billReminder"
                aria-label="还款与到期提醒"
                @click="ledger.billReminder = !ledger.billReminder"
              >
                <span class="ht-switch__thumb" />
              </button>
            </li>

            <li v-if="!isMockMode" class="ht-row">
              <div class="ht-row__identity">
                <div>
                  <div class="ht-row__title">桌面到期通知</div>
                  <div class="ht-row__sub">开启后，页面打开期间可接收到期通知。</div>
                  <p v-if="notificationNotice" class="preview-note" role="status">{{ notificationNotice }}</p>
                </div>
              </div>
              <button type="button" role="switch" class="ht-switch"
                :class="{ 'is-on': ledger.desktopReminders }" :aria-checked="ledger.desktopReminders"
                aria-label="桌面到期通知" @click="toggleDesktopReminders"><span class="ht-switch__thumb" /></button>
            </li>

            <li class="ht-row">
              <div class="ht-row__identity">
                <span class="ht-icon-box ht-icon-box--expense">
                  <Remind theme="outline" size="18" :stroke-width="3.2" style="color: var(--ht-money-expense)" />
                </span>
                <div>
                  <div class="ht-row__title">预算用量预警</div>
                  <div class="ht-row__sub">分类预算使用率达到 85% 时触发预警</div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                class="ht-switch"
                :class="{ 'is-on': ledger.budgetReminder }"
                :aria-checked="ledger.budgetReminder"
                aria-label="预算用量预警"
                @click="ledger.budgetReminder = !ledger.budgetReminder"
              >
                <span class="ht-switch__thumb" />
              </button>
            </li>
          </ul>
        </WalletPanel>

        <WalletBackup :key="backupPanelKey" />

        <WalletPanel title="重置数据">
          <p class="preview-note">清空所有账本、交易记录、账户、标签、预算、提醒及自定义设置。</p>
          <button type="button" class="ghost-btn reset-trigger reset-start" @click="openResetDialog">重置所有数据</button>
          <p v-if="resetNotice" class="inline-notice" role="status">{{ resetNotice }}</p>
        </WalletPanel>
      </div>

      <!-- 右侧实时预览 -->
      <WalletPanel title="设置预览" :subtitle="`${ledger.currentBook} · ${ledger.baseCurrency}`">
        <div class="preview-amounts">
          <div v-for="row in previewRows" :key="row.label" class="preview-chip">
            <span class="preview-chip__label">{{ row.label }}</span>
            <strong class="preview-chip__val tnum" :class="row.cls">{{ row.text }}</strong>
          </div>
        </div>

        <div class="preview-block">
          <h3>日历表头顺序</h3>
          <div class="preview-week" aria-label="星期顺序">
            <span v-for="(day, idx) in weekLabels" :key="day" :class="{ 'is-first': idx === 0 }">
              {{ day }}
            </span>
          </div>
        </div>

        <div class="preview-block">
          <h3>当前提醒状态</h3>
          <ul class="ht-list">
            <li class="ht-row preview-status-row">
              <span>还款与到期提醒</span>
              <span class="status-tag" :class="{ 'is-active': ledger.billReminder }">
                {{ ledger.billReminder ? "已开启" : "已关闭" }}
              </span>
            </li>
            <li class="ht-row preview-status-row">
              <span>预算用量预警</span>
              <span class="status-tag" :class="{ 'is-active': ledger.budgetReminder }">
                {{ ledger.budgetReminder ? "已开启" : "已关闭" }}
              </span>
            </li>
          </ul>
        </div>

        <p class="preview-note">
          折算金额依据「汇率管理」中的实时配置计算；切换默认账本会同步顶栏、「记一笔」分类选项与首页概览。
        </p>
      </WalletPanel>
    </div>

    <!-- 2. 账本管理 -->
    <div v-else-if="activeTab === 'books'" class="wallet-grid">
      <WalletPanel title="全部账本" :subtitle="`共 ${ledger.bookList.length} 个独立账本空间`">
        <ul class="ht-list">
          <li v-for="book in ledger.bookList" :key="book.id" class="book-row">
            <div class="book-row__main">
              <span class="ht-icon-box" :class="{ 'is-current-box': ledger.currentBook === book.name }">
                <BookOpen
                  theme="outline"
                  size="18"
                  :stroke-width="3.2"
                  :style="{ color: ledger.currentBook === book.name ? 'var(--ht-accent)' : 'var(--ht-ink-secondary)' }"
                />
              </span>
              <div class="book-row__info">
                <div class="book-row__title-line">
                  <strong>{{ book.name }}</strong>
                  <span class="mini-pill tnum">{{ book.currency }}</span>
                  <span v-if="ledger.currentBook === book.name" class="current-badge">当前默认</span>
                </div>
                <p class="book-row__desc">{{ book.description }}</p>
                <span class="book-row__stats tnum">
                  {{ getBookCategoryStats(book.name).expenseCount }} 个支出类 ·
                  {{ getBookCategoryStats(book.name).incomeCount }} 个收入类 ·
                  {{ getBookCategoryStats(book.name).subCount }} 个二级分类
                </span>
              </div>
            </div>

            <div class="book-row__actions">
              <button
                v-if="ledger.currentBook !== book.name"
                type="button"
                class="ghost-btn"
                @click="ledger.currentBook = book.name"
              >
                设为默认
              </button>
              <button type="button" class="ghost-btn" @click="jumpToBookCategories(book.name)">
                管理分类
              </button>
              <button
                type="button"
                class="icon-action"
                :aria-label="`编辑${book.name}`"
                title="编辑账本"
                @click="startEditBook(book)"
              >
                <Edit theme="outline" size="14" :stroke-width="3.2" />
              </button>
              <button
                type="button"
                class="icon-action is-danger"
                :disabled="ledger.bookList.length <= 1"
                :aria-label="`删除${book.name}`"
                title="删除账本"
                @click="removeBook(book.name)"
              >
                <Delete theme="outline" size="14" :stroke-width="3.2" />
              </button>
            </div>
          </li>
        </ul>
      </WalletPanel>

      <WalletPanel
        :title="editingBookTarget ? `编辑账本 · ${editingBookTarget}` : '新建账本'"
        :subtitle="editingBookTarget ? '修改名称、本位币或用途描述' : '创建后自动初始化一套一二级分类'"
      >
        <form class="settings-fields" @submit.prevent="submitBookForm">
          <label class="field-group">
            <span class="field-label">账本名称</span>
            <input
              v-model="bookForm.name"
              type="text"
              class="ht-input"
              maxlength="18"
              placeholder="例如：家居装修、副业项目"
            />
          </label>

          <!-- 账本本位币定制下拉 -->
          <div class="field-group picker-wrap" ref="bookFormCurrencyRef">
            <span class="field-label">账本本位币</span>
            <button
              type="button"
              class="picker-trigger"
              :class="{ 'is-open': activeDropdown === 'bookFormCurrency' }"
              :aria-expanded="activeDropdown === 'bookFormCurrency'"
              aria-haspopup="listbox"
              @click="toggleDropdown('bookFormCurrency')"
            >
              <span class="picker-trigger__main">
                <span>{{ getCurrencyLabel(bookForm.currency) }}</span>
              </span>
              <Down
                theme="outline"
                size="13"
                :stroke-width="3.2"
                class="picker-chevron"
                :class="{ 'is-rotated': activeDropdown === 'bookFormCurrency' }"
              />
            </button>

            <Transition name="picker-pop">
              <div
                v-if="activeDropdown === 'bookFormCurrency'"
                class="picker-popover"
                role="listbox"
                aria-label="选择账本本位币"
              >
                <button
                  v-for="item in ledger.exchangeRates"
                  :key="item.code"
                  type="button"
                  role="option"
                  class="picker-option"
                  :class="{ 'is-selected': bookForm.currency === item.code }"
                  :aria-selected="bookForm.currency === item.code"
                  @click="
                    bookForm.currency = item.code;
                    activeDropdown = null;
                  "
                >
                  <span class="picker-option__main">
                    <span class="picker-option__title">{{ item.name }}（{{ item.code }}）</span>
                    <span class="picker-option__sub tnum">1 {{ item.code }} = {{ item.rateToCny }} CNY</span>
                  </span>
                  <Check
                    v-if="bookForm.currency === item.code"
                    theme="outline"
                    size="14"
                    :stroke-width="3.5"
                    class="picker-check"
                  />
                </button>
              </div>
            </Transition>
          </div>

          <label class="field-group">
            <span class="field-label">用途说明</span>
            <input
              v-model="bookForm.description"
              type="text"
              class="ht-input"
              maxlength="40"
              placeholder="简要记录该账本覆盖的场景或预算范围"
            />
          </label>

          <p v-if="bookNotice" class="inline-notice">{{ bookNotice }}</p>

          <div class="form-actions">
            <button v-if="editingBookTarget" type="button" class="ghost-btn" @click="startCreateBook">
              取消编辑
            </button>
            <button type="submit" class="primary-btn">
              <Plus v-if="!editingBookTarget" theme="outline" size="14" :stroke-width="3.5" />
              <span>{{ editingBookTarget ? "保存修改" : "新建账本" }}</span>
            </button>
          </div>
        </form>
      </WalletPanel>
    </div>

    <!-- 3. 分类管理（分账本一二级分类） -->
    <div v-else-if="activeTab === 'categories'" class="wallet-stack">
      <WalletPanel
        title="分账本分类配置"
        subtitle="每个账本可维护独立的支出 / 收入一二级分类，「记一笔」将实时同步所选账本规则"
      >
        <div class="cat-toolbar">
          <div class="picker-wrap cat-book-picker" ref="catBookRef">
            <button
              type="button"
              class="picker-trigger"
              :class="{ 'is-open': activeDropdown === 'catBook' }"
              :aria-expanded="activeDropdown === 'catBook'"
              aria-haspopup="listbox"
              @click="toggleDropdown('catBook')"
            >
              <span class="picker-trigger__main">
                <BookOpen theme="outline" size="15" :stroke-width="3.2" class="picker-icon" />
                <span>{{ selectedCategoryBook }}</span>
              </span>
              <Down
                theme="outline"
                size="13"
                :stroke-width="3.2"
                class="picker-chevron"
                :class="{ 'is-rotated': activeDropdown === 'catBook' }"
              />
            </button>

            <Transition name="picker-pop">
              <div
                v-if="activeDropdown === 'catBook'"
                class="picker-popover"
                role="listbox"
                aria-label="选择需要管理分类的账本"
              >
                <button
                  v-for="book in ledger.bookList"
                  :key="book.id"
                  type="button"
                  role="option"
                  class="picker-option"
                  :class="{ 'is-selected': selectedCategoryBook === book.name }"
                  :aria-selected="selectedCategoryBook === book.name"
                  @click="selectCategoryBook(book.name)"
                >
                  <span class="picker-option__main">
                    <span class="picker-option__title">{{ book.name }}</span>
                    <span class="picker-option__sub">{{ book.description }}</span>
                  </span>
                  <Check
                    v-if="selectedCategoryBook === book.name"
                    theme="outline"
                    size="14"
                    :stroke-width="3.5"
                    class="picker-check"
                  />
                </button>
              </div>
            </Transition>
          </div>

          <div class="ht-seg" role="tablist" aria-label="分类收支类型">
            <button
              type="button"
              role="tab"
              :class="{ 'is-active': categoryType === 0 }"
              :aria-selected="categoryType === 0"
              @click="switchCategoryType(0)"
            >
              <span class="tone-dot tone-dot--expense" />
              支出分类
            </button>
            <button
              type="button"
              role="tab"
              :class="{ 'is-active': categoryType === 1 }"
              :aria-selected="categoryType === 1"
              @click="switchCategoryType(1)"
            >
              <span class="tone-dot tone-dot--income" />
              收入分类
            </button>
          </div>

          <span v-if="categoryNotice" class="inline-notice inline-notice--compact">{{ categoryNotice }}</span>
        </div>
      </WalletPanel>

      <div class="cat-grid">
        <!-- 左侧：一级分类列表 -->
        <WalletPanel
          :title="`一级分类（${bookCategories.length}）`"
          :subtitle="`${selectedCategoryBook} · ${categoryType === 0 ? '支出' : '收入'}`"
        >
          <template #actions>
            <button type="button" class="primary-btn primary-btn--compact" @click="openCreateParentModal">
              <Plus theme="outline" size="13" :stroke-width="3.5" />
              <span>新增一级分类</span>
            </button>
          </template>

          <ul class="ht-list">
            <li
              v-for="cat in bookCategories"
              :key="cat.name"
              class="cat-parent-row"
              :class="[
                categoryType === 0 ? 'is-expense-tone' : 'is-income-tone',
                { 'is-selected': activeParentMeta?.name === cat.name },
              ]"
              @click="selectedParentName = cat.name"
            >
              <div class="cat-parent-row__left">
                <span
                  class="ht-icon-box cat-icon-box"
                  :class="categoryType === 0 ? 'ht-icon-box--expense' : 'ht-icon-box--income'"
                >
                  <CategoryIcon
                    :icon="cat.icon"
                    :tone="categoryType === 0 ? 'expense' : 'income'"
                    :size="18"
                  />
                </span>

                <div class="cat-parent-row__meta">
                  <strong>{{ cat.name }}</strong>
                  <span class="tnum">{{ cat.subCategories.length }} 个二级分类</span>
                </div>
              </div>

              <div class="cat-parent-row__actions" @click.stop>
                <button
                  type="button"
                  class="icon-action"
                  :aria-label="`编辑${cat.name}`"
                  @click="openEditParentModal(cat)"
                >
                  <Edit theme="outline" size="13" :stroke-width="3.2" />
                </button>
                <button
                  type="button"
                  class="icon-action is-danger"
                  :disabled="bookCategories.length <= 1"
                  :aria-label="`删除${cat.name}`"
                  @click="handleDeleteParent(cat.name)"
                >
                  <Delete theme="outline" size="13" :stroke-width="3.2" />
                </button>
              </div>
            </li>
          </ul>
        </WalletPanel>

        <!-- 右侧：二级分类明细 -->
        <WalletPanel
          v-if="activeParentMeta"
          :title="`${activeParentMeta.name} · 二级分类`"
          :subtitle="`共 ${activeParentMeta.subCategories.length} 个细分项`"
        >
          <template #actions>
            <div class="cat-sub-head-actions">
              <span
                class="type-pill"
                :class="categoryType === 0 ? 'type-pill--expense' : 'type-pill--income'"
              >
                {{ categoryType === 0 ? "支出子类" : "收入子类" }}
              </span>
              <button type="button" class="primary-btn primary-btn--compact" @click="openCreateSubModal">
                <Plus theme="outline" size="13" :stroke-width="3.5" />
                <span>新增二级分类</span>
              </button>
            </div>
          </template>

          <ul class="ht-list">
            <li v-for="sub in activeParentMeta.subCategories" :key="sub.name" class="cat-sub-row">
              <div class="cat-sub-row__left">
                <span
                  class="ht-icon-box sub-icon-box"
                  :class="categoryType === 0 ? 'ht-icon-box--expense' : 'ht-icon-box--income'"
                >
                  <CategoryIcon
                    :icon="sub.icon"
                    :tone="categoryType === 0 ? 'expense' : 'income'"
                    :size="16"
                  />
                </span>
                <span class="cat-sub-name">{{ sub.name }}</span>
              </div>

              <div class="cat-sub-row__actions">
                <button
                  type="button"
                  class="icon-action"
                  :aria-label="`编辑${sub.name}`"
                  @click="openEditSubModal(sub)"
                >
                  <Edit theme="outline" size="13" :stroke-width="3.2" />
                </button>
                <button
                  type="button"
                  class="icon-action is-danger"
                  :disabled="activeParentMeta.subCategories.length <= 1"
                  :aria-label="`删除${sub.name}`"
                  @click="handleDeleteSub(sub.name)"
                >
                  <Delete theme="outline" size="13" :stroke-width="3.2" />
                </button>
              </div>
            </li>
          </ul>
        </WalletPanel>
      </div>
    </div>

    <!-- 4. 账户设置（五大类账户管理，支持信用额度与应收应付主体） -->
    <div v-else-if="activeTab === 'accounts'" class="cat-section">
      <WalletPanel
        title="账户与资产类型管理"
        :subtitle="`共 ${allManageAccounts.length} 个账户 · 支持资金 / 信用 / 充值 / 理财 / 应收应付`"
      >
        <template #actions>
          <div class="acc-head-actions">
            <div class="ht-seg" role="group" aria-label="筛选账户分类">
              <button
                v-for="filter in (['全部', '资金账户', '信用账户', '充值账户', '理财账户', '应收应付'] as const)"
                :key="filter"
                type="button"
                :class="{ 'is-active': accountFilter === filter }"
                @click="accountFilter = filter"
              >
                {{ filter }}
              </button>
            </div>
            <button type="button" class="primary-btn primary-btn--compact" @click="openCreateAccountModal">
              <Plus theme="outline" size="13" :stroke-width="3.5" />
              <span>新增账户</span>
            </button>
          </div>
        </template>

        <p v-if="accountNotice" class="inline-notice">{{ accountNotice }}</p>

        <ul class="ht-list">
          <li v-for="acc in visibleManageAccounts" :key="acc.id" class="book-row">
            <div class="book-row__main">
              <span class="ht-icon-box" :class="acc.group === 'debt' ? 'ht-icon-box--expense' : acc.category === '应收应付' ? 'ht-icon-box--income' : ''">
                <AccountIcon class="acc-svg" :icon="acc.path" />
              </span>
              <div class="book-row__info">
                <div class="book-row__title-line">
                  <strong>{{ acc.name }}</strong>
                  <span class="mini-pill">{{ acc.category }}</span>
                  <span v-if="acc.category === '应收应付'" class="mini-pill">
                    {{ acc.group === "debt" ? "应付" : "应收" }} · {{ acc.typeLabel }}
                  </span>
                  <span v-if="acc.creditLimit && acc.creditLimit > 0" class="mini-pill tnum">
                    授信 {{ ledger.formatCurrency(acc.creditLimit, acc.currency) }}
                  </span>
                </div>
                <p class="book-row__desc">
                  {{ acc.remark }} · 当前余额
                  <span
                    class="tnum acc-bal-inline"
                    :class="{
                      'is-cash': (acc.group === 'asset' && (acc.category === '资金账户' || acc.category === '应收应付')) || (acc.group === 'debt' && acc.balance < 0),
                      'is-credit': acc.group === 'debt' && acc.balance >= 0,
                    }"
                  >
                    {{ ledger.formatCurrency(acc.group === "debt" ? 0 - acc.balance : acc.balance, acc.currency) }}
                  </span>
                  <span v-if="acc.currency !== ledger.baseCurrency" class="tnum">
                    （≈ {{ ledger.formatCurrency(acc.group === "debt" ? 0 - acc.baseBalance : acc.baseBalance, ledger.baseCurrency) }}）
                  </span>
                  <span v-if="acc.category === '信用账户' && acc.balance < 0"> · 溢缴款</span>
                  <span v-if="acc.dueDate" class="tnum"> · 预计归还 {{ acc.dueDate }}</span>
                </p>
              </div>
            </div>

            <div class="book-row__actions">
              <div class="picker-wrap acc-currency-picker" :ref="(el) => setAccRowWrapRef(acc.id, el)">
                <button
                  type="button"
                  class="picker-trigger picker-trigger--compact tnum"
                  :class="{ 'is-open': openAccCurrencyId === acc.id }"
                  :aria-expanded="openAccCurrencyId === acc.id"
                  aria-haspopup="listbox"
                  @click="toggleAccRowCurrency(acc.id)"
                >
                  <span>主货币 · {{ acc.currency }}</span>
                  <Down
                    theme="outline"
                    size="12"
                    :stroke-width="3.2"
                    class="picker-chevron"
                    :class="{ 'is-rotated': openAccCurrencyId === acc.id }"
                  />
                </button>

                <Transition name="picker-pop">
                  <div
                    v-if="openAccCurrencyId === acc.id"
                    class="picker-popover picker-popover--right"
                    role="listbox"
                    :aria-label="`设置${acc.name}主货币`"
                  >
                    <button
                      v-for="item in ledger.exchangeRates"
                      :key="item.code"
                      type="button"
                      role="option"
                      class="picker-option"
                      :class="{ 'is-selected': acc.currency === item.code }"
                      :aria-selected="acc.currency === item.code"
                      @click="pickAccRowCurrency(acc.group, acc.id, item.code)"
                    >
                      <span class="picker-option__main">
                        <span class="picker-option__title">{{ item.code }} · {{ item.name }}</span>
                        <span class="picker-option__sub tnum">
                          1 {{ item.code }} = {{ ledger.convertAmount(1, item.code, ledger.baseCurrency) }} {{ ledger.baseCurrency }}
                        </span>
                      </span>
                      <Check
                        v-if="acc.currency === item.code"
                        theme="outline"
                        size="14"
                        :stroke-width="3.5"
                        class="picker-check"
                      />
                    </button>
                  </div>
                </Transition>
              </div>

              <button
                type="button"
                class="icon-action"
                :aria-label="`编辑${acc.name}`"
                title="编辑账户资料与图标"
                @click="startEditAccount(acc)"
              >
                <Edit theme="outline" size="14" :stroke-width="3.2" />
              </button>
            </div>
          </li>
        </ul>
      </WalletPanel>
    </div>

    <!-- 4.5 快捷模板管理 -->
    <div v-else-if="activeTab === 'templates'" class="cat-section">
      <WalletTemplates />
    </div>

    <!-- 5. 标签管理（所有账本通用标签） -->
    <div v-else-if="activeTab === 'tags'" class="wallet-grid">
      <WalletPanel
        title="通用标签库"
        :subtitle="`共 ${ledger.tags.length} 个标签 · 跨所有账本通用，支持记账多选与联合统计`"
      >
        <p v-if="tagNotice" class="inline-notice">{{ tagNotice }}</p>

        <ul class="ht-list">
          <li v-for="tag in ledger.tags" :key="tag.id" class="book-row">
            <div class="book-row__main">
              <span
                class="tag-color-badge"
                :style="{ background: tag.color + '1a', borderColor: tag.color + '44' }"
              >
                <span class="tag-color-dot" :style="{ background: tag.color }" />
              </span>
              <div class="book-row__info">
                <div class="book-row__title-line">
                  <strong>{{ tag.name }}</strong>
                  <span class="mini-pill tnum">全局通用</span>
                  <span class="mini-pill tnum">关联 {{ ledger.getTagUsageCount(tag.name) }} 笔账单</span>
                </div>
                <p class="book-row__desc">{{ tag.description || "跨所有账本通用标签" }}</p>
              </div>
            </div>

            <div class="book-row__actions">
              <button
                type="button"
                class="icon-action"
                :aria-label="`编辑标签${tag.name}`"
                title="编辑标签"
                @click="startEditTag(tag)"
              >
                <Edit theme="outline" size="14" :stroke-width="3.2" />
              </button>
              <button
                type="button"
                class="icon-action is-danger"
                :aria-label="`删除标签${tag.name}`"
                title="删除标签"
                @click="removeTag(tag)"
              >
                <Delete theme="outline" size="14" :stroke-width="3.2" />
              </button>
            </div>
          </li>
        </ul>
      </WalletPanel>

      <WalletPanel
        :title="editingTagId ? `编辑标签 · ${tagForm.name}` : '新建通用标签'"
        subtitle="所有账本均可直接使用并参与「统计」多维汇总"
      >
        <form class="settings-fields" @submit.prevent="submitTagForm">
          <label class="field-group">
            <span class="field-label">标签名称</span>
            <input
              v-model="tagForm.name"
              type="text"
              class="ht-input"
              maxlength="12"
              placeholder="例如：出差垫付、节日礼物、健身打卡"
            />
          </label>

          <div class="field-group">
            <span class="field-label">标识色彩</span>
            <div class="tag-swatch-row" role="radiogroup" aria-label="选择标签标识色">
              <button
                v-for="preset in tagColorPresets"
                :key="preset.color"
                type="button"
                class="tag-swatch-btn"
                :class="{ 'is-selected': tagForm.color === preset.color }"
                :style="{ '--swatch': preset.color }"
                :title="preset.label"
                :aria-label="preset.label"
                @click="tagForm.color = preset.color"
              >
                <span class="tag-swatch-core" />
              </button>
            </div>
          </div>

          <label class="field-group">
            <span class="field-label">适用场景说明（选填）</span>
            <input
              v-model="tagForm.description"
              type="text"
              class="ht-input"
              maxlength="30"
              placeholder="说明该标签用于哪类跨账本场景"
            />
          </label>

          <div class="tag-preview-box">
            <span class="field-label">样式预览</span>
            <span
              class="tag-preview-pill"
              :style="{
                borderColor: tagForm.color + '55',
                background: tagForm.color + '16',
                color: tagForm.color,
              }"
            >
              <span class="tag-color-dot" :style="{ background: tagForm.color }" />
              <span>{{ tagForm.name.trim() || "示例标签" }}</span>
            </span>
          </div>

          <div class="form-actions">
            <button v-if="editingTagId" type="button" class="ghost-btn" @click="startCreateTag">
              取消编辑
            </button>
            <button type="submit" class="primary-btn">
              <Plus v-if="!editingTagId" theme="outline" size="14" :stroke-width="3.5" />
              <span>{{ editingTagId ? "保存标签修改" : "新增通用标签" }}</span>
            </button>
          </div>
        </form>
      </WalletPanel>
    </div>

    <!-- 6. 汇率管理 -->
    <div v-else-if="activeTab === 'rates'" class="wallet-grid">
      <WalletPanel title="多币种汇率基准" subtitle="锚定人民币 CNY = 1，手动校准优先用于换算">
        <template #actions>
          <div class="rate-actions">
            <button v-if="!isMockMode" type="button" class="ghost-btn" :disabled="ledger.ratesLoading" @click="syncRates">
              <Refresh theme="outline" size="13" :stroke-width="3.2" />
              <span>{{ ledger.ratesLoading ? "同步中…" : "立即同步" }}</span>
            </button>
            <button type="button" class="ghost-btn" @click="handleResetRates">清除手动校准</button>
          </div>
        </template>

        <p v-if="!isMockMode" class="preview-note">
          每天北京时间 09:00 尝试同步
          <a href="https://frankfurter.dev/" target="_blank" rel="noopener noreferrer">Frankfurter</a> 参考汇率。
          {{ ledger.marketRates.syncedAt ? `最近同步 ${formatRateDate(ledger.marketRates.syncedAt)}` : "尚未取得参考汇率。" }}
        </p>
        <p v-if="rateNotice" class="inline-notice" role="status">{{ rateNotice }}</p>

        <ul class="ht-list">
          <li v-for="rate in ledger.exchangeRates" :key="rate.code" class="rate-row">
            <div class="rate-row__identity">
              <span class="currency-badge tnum">{{ rate.symbol }}</span>
              <div class="rate-row__meta">
                <div class="rate-row__title-line">
                  <strong>{{ rate.code }}</strong>
                  <span>{{ rate.name }}</span>
                  <span class="source-pill" :class="{ 'is-custom': rate.source === '手动校准' }">
                    {{ rate.source }}
                  </span>
                </div>
                <span class="rate-row__sub tnum">
                  1 CNY ≈ {{ (1 / rate.rateToCny).toPrecision(7) }} {{ rate.code }}
                  <template v-if="rate.updatedAt"> · {{ formatRateDate(rate.updatedAt) }}</template>
                </span>
              </div>
            </div>

            <div class="rate-row__editor">
              <span class="rate-eq tnum">1 {{ rate.code }} =</span>
              <input
                v-if="rate.code !== 'CNY'"
                v-model="rateDrafts[rate.code]"
                type="number"
                step="any"
                min="0"
                class="ht-input ht-input--rate tnum"
                :aria-label="`${rate.name} 兑人民币汇率`"
                @keydown.enter.prevent="saveRate(rate.code)"
              />
              <span v-else class="rate-locked tnum">1.0000</span>
              <span class="rate-unit tnum">CNY</span>
              <button
                v-if="rate.code !== 'CNY'"
                type="button"
                class="ghost-btn ghost-btn--xs"
                @click="saveRate(rate.code)"
              >
                应用
              </button>
            </div>
          </li>
        </ul>

        <div class="rate-add-row">
          <span class="field-label">新增 / 校准其他币种</span>
          <span class="rate-eq tnum">1</span>
          <input
            v-model="newRateCode"
            type="text"
            maxlength="3"
            class="ht-input rate-code-input tnum"
            placeholder="USD"
            aria-label="新增币种代码"
            @keydown.enter.prevent="addRate"
          />
          <span class="rate-eq tnum">=</span>
          <input
            v-model="newRateValue"
            type="number"
            step="any"
            min="0"
            class="ht-input ht-input--rate tnum"
            placeholder="兑 CNY 汇率"
            aria-label="新增币种兑人民币汇率"
            @keydown.enter.prevent="addRate"
          />
          <span class="rate-unit tnum">CNY</span>
          <button type="button" class="ghost-btn ghost-btn--xs" @click="addRate">添加</button>
        </div>
        <p class="preview-note">可输入任意 3 位大写币种代码（如 USD、GBP），添加后即可在账户与记账中使用。</p>
      </WalletPanel>

      <!-- 右侧：实时换算器与账本币种速览 -->
      <div class="wallet-stack">
        <WalletPanel title="汇率换算试算" subtitle="实时依据左侧汇率表计算">
          <div class="calc-box">
            <label class="field-group">
              <span class="field-label">换算金额</span>
              <input
                v-model="calcAmountText"
                type="number"
                step="0.01"
                min="0"
                class="ht-input ht-input--calc tnum"
                placeholder="输入金额"
              />
            </label>

            <div class="calc-pair">
              <div class="picker-wrap" ref="rateFromRef">
                <span class="field-label">原币种</span>
                <button
                  type="button"
                  class="picker-trigger"
                  :class="{ 'is-open': activeDropdown === 'rateFrom' }"
                  @click="toggleDropdown('rateFrom')"
                >
                  <span class="picker-trigger__main tnum">{{ calcFrom }} · {{ calcSourceMeta.name }}</span>
                  <Down theme="outline" size="13" :stroke-width="3.2" class="picker-chevron" />
                </button>
                <Transition name="picker-pop">
                  <div v-if="activeDropdown === 'rateFrom'" class="picker-popover" role="listbox">
                    <button
                      v-for="item in ledger.exchangeRates"
                      :key="item.code"
                      type="button"
                      class="picker-option"
                      :class="{ 'is-selected': calcFrom === item.code }"
                      @click="
                        calcFrom = item.code;
                        activeDropdown = null;
                      "
                    >
                      <span class="picker-option__title">{{ item.code }} · {{ item.name }}</span>
                      <Check v-if="calcFrom === item.code" theme="outline" size="14" :stroke-width="3.5" class="picker-check" />
                    </button>
                  </div>
                </Transition>
              </div>

              <button
                type="button"
                class="swap-circle"
                title="交换币种"
                aria-label="交换换算币种"
                @click="swapCalcCurrencies"
              >
                <Exchange theme="outline" size="15" :stroke-width="3.2" />
              </button>

              <div class="picker-wrap" ref="rateToRef">
                <span class="field-label">目标币种</span>
                <button
                  type="button"
                  class="picker-trigger"
                  :class="{ 'is-open': activeDropdown === 'rateTo' }"
                  @click="toggleDropdown('rateTo')"
                >
                  <span class="picker-trigger__main tnum">{{ calcTo }} · {{ calcTargetMeta.name }}</span>
                  <Down theme="outline" size="13" :stroke-width="3.2" class="picker-chevron" />
                </button>
                <Transition name="picker-pop">
                  <div v-if="activeDropdown === 'rateTo'" class="picker-popover" role="listbox">
                    <button
                      v-for="item in ledger.exchangeRates"
                      :key="item.code"
                      type="button"
                      class="picker-option"
                      :class="{ 'is-selected': calcTo === item.code }"
                      @click="
                        calcTo = item.code;
                        activeDropdown = null;
                      "
                    >
                      <span class="picker-option__title">{{ item.code }} · {{ item.name }}</span>
                      <Check v-if="calcTo === item.code" theme="outline" size="14" :stroke-width="3.5" class="picker-check" />
                    </button>
                  </div>
                </Transition>
              </div>
            </div>

            <div class="calc-result-card">
              <span class="calc-result-card__label">折合目标金额</span>
              <strong class="calc-result-card__val tnum">
                {{ calcTargetMeta.symbol }} {{ formatCalcNumber(calcResult, calcTo) }} {{ calcTo }}
              </strong>
              <span class="calc-result-card__sub tnum">
                当前交叉汇率：1 {{ calcFrom }} = {{ calcCrossRate.toPrecision(7) }} {{ calcTo }}
              </span>
            </div>
          </div>
        </WalletPanel>

        <WalletPanel title="账本币种映射" :subtitle="`仅作展示与筛选；记账以账户主货币为准，统计统一折算 ${ledger.baseCurrency}`">
          <ul class="ht-list">
            <li v-for="book in ledger.bookList" :key="book.id" class="ht-row preview-status-row">
              <span>{{ book.name }}</span>
              <span class="tnum book-rate-text">
                1 {{ book.currency }} = {{ ledger.convertAmount(1, book.currency, ledger.baseCurrency) }}
                {{ ledger.baseCurrency }}
              </span>
            </li>
          </ul>
        </WalletPanel>
      </div>
    </div>

    <!-- 一/二级分类新增 & 编辑卡片弹窗（图标选择器保持纯中性灰黑展示，加入收支分类后才着色） -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div
          v-if="categoryModal.open"
          class="cat-modal-overlay"
          role="dialog"
          aria-modal="true"
          :aria-label="categoryModalTitle"
          @click.self="closeCategoryModal"
        >
          <div class="cat-modal-card">
            <div class="cat-modal-head">
              <div>
                <h2 class="cat-modal-title">{{ categoryModalTitle }}</h2>
                <p class="cat-modal-sub">{{ categoryModalSubtitle }}</p>
              </div>
              <button
                type="button"
                class="cat-modal-close"
                aria-label="关闭分类弹窗"
                @click="closeCategoryModal"
              >
                <Close theme="outline" size="16" :stroke-width="3.2" />
              </button>
            </div>

            <form class="cat-modal-form" @submit.prevent="submitCategoryModal">
              <div class="cat-modal-name-row">
                <div class="cat-selected-preview" :title="selectedIconLabel">
                  <CategoryIcon :icon="categoryModal.icon" tone="neutral" :size="22" />
                </div>
                <label class="field-group cat-modal-name-field">
                  <span class="field-label">分类名称</span>
                  <input
                    v-model="categoryModal.name"
                    type="text"
                    class="ht-input"
                    maxlength="12"
                    placeholder="输入分类名称，例如：精品咖啡、地铁公交..."
                    autofocus
                  />
                </label>
              </div>

              <div class="cat-modal-picker-head">
                <span class="field-label">选择图标 · {{ selectedIconLabel }}</span>
                <span class="cat-modal-picker-hint">按类型浏览（中性图标展示，保存后按收支类型自动着色）</span>
              </div>

              <div class="icon-group-tabs" role="tablist" aria-label="按类型筛选图标">
                <button
                  type="button"
                  role="tab"
                  class="icon-group-tab"
                  :class="{ 'is-active': categoryModal.iconGroup === '全部' }"
                  :aria-selected="categoryModal.iconGroup === '全部'"
                  @click="categoryModal.iconGroup = '全部'"
                >
                  全部
                </button>
                <button
                  v-for="group in categoryIconGroups"
                  :key="group.group"
                  type="button"
                  role="tab"
                  class="icon-group-tab"
                  :class="{ 'is-active': categoryModal.iconGroup === group.group }"
                  :aria-selected="categoryModal.iconGroup === group.group"
                  @click="categoryModal.iconGroup = group.group"
                >
                  {{ group.group }}
                </button>
              </div>

              <div class="icon-library-scroll">
                <section
                  v-for="group in filteredIconGroups"
                  :key="group.group"
                  class="icon-group-block"
                >
                  <div class="icon-group-title">{{ group.group }}</div>
                  <div class="icon-library-grid">
                    <button
                      v-for="preset in group.items"
                      :key="preset.icon"
                      type="button"
                      class="icon-library-tile"
                      :class="{ 'is-selected': categoryModal.icon === preset.icon }"
                      :title="preset.label"
                      @click="categoryModal.icon = preset.icon"
                    >
                      <CategoryIcon :icon="preset.icon" tone="neutral" :size="20" />
                      <span class="icon-library-tile__label">{{ preset.label }}</span>
                    </button>
                  </div>
                </section>
              </div>

              <p v-if="categoryModal.error" class="cat-modal-error">{{ categoryModal.error }}</p>

              <div class="cat-modal-footer">
                <button type="button" class="ghost-btn" @click="closeCategoryModal">取消</button>
                <button type="submit" class="primary-btn">
                  {{ categoryModal.mode.startsWith("create") ? "确认新增" : "保存修改" }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- 账户 / 账户类型新增 & 编辑卡片弹窗 -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div
          v-if="accountModal.open"
          class="cat-modal-overlay"
          role="dialog"
          aria-modal="true"
          :aria-label="editingAccount ? '编辑账户' : '新增账户'"
          @click.self="closeAccountModal"
        >
          <div class="cat-modal-card cat-modal-card--wide">
            <div class="cat-modal-head">
              <div>
                <h2 class="cat-modal-title">
                  {{ editingAccount ? `编辑账户 · ${accountForm.name}` : "新增账户 / 账户类型" }}
                </h2>
                <p class="cat-modal-sub">
                  {{
                    editingAccount
                      ? "修改账户名称、类型、图标或主货币配置"
                      : "支持银行卡、信用卡、支付宝/微信、股票理财与地铁交通充值卡"
                  }}
                </p>
              </div>
              <button
                type="button"
                class="cat-modal-close"
                aria-label="关闭账户弹窗"
                @click="closeAccountModal"
              >
                <Close theme="outline" size="16" :stroke-width="3.2" />
              </button>
            </div>

            <form class="cat-modal-form" @submit.prevent="submitAccountForm">
              <div class="acc-modal-scroll-body">
                <div v-if="!editingAccount || editingAccount.group === 'asset'" class="field-group">
                  <span class="field-label">账户分类</span>
                  <div class="ht-seg" role="tablist" aria-label="选择账户分类">
                    <button
                      v-for="cat in (['资金账户', '信用账户', '充值账户', '理财账户', '应收应付'] as const)"
                      :key="cat"
                      type="button"
                      role="tab"
                      :disabled="Boolean(editingAccount && cat === '信用账户')"
                      :class="{ 'is-active': accountForm.category === cat }"
                      @click="selectModalAccountCategory(cat)"
                    >
                      {{ cat }}
                    </button>
                  </div>
                </div>

                <div v-if="accountForm.category === '资金账户'" class="field-group">
                  <span class="field-label">账户形态</span>
                  <div class="ht-seg" role="tablist" aria-label="选择资金账户形态">
                    <button
                      type="button"
                      role="tab"
                      :class="{ 'is-active': accountForm.type === '储蓄卡' }"
                      @click="accountForm.type = '储蓄卡'"
                    >
                      储蓄卡
                    </button>
                    <button
                      type="button"
                      role="tab"
                      :class="{ 'is-active': accountForm.type === '电子钱包' }"
                      @click="accountForm.type = '电子钱包'"
                    >
                      电子钱包
                    </button>
                  </div>
                </div>

                <div v-if="accountForm.category === '应收应付'" class="field-group">
                  <span class="field-label">往来类型（主体为人或机构，如张三借出、XX租赁押金）</span>
                  <div class="counterparty-type-grid">
                    <button
                      v-for="t in receivableTypeOptions"
                      :key="t"
                      type="button"
                      class="cp-type-btn cp-type-btn--recv"
                      :disabled="Boolean(editingAccount && editingAccount.group === 'debt')"
                      :class="{ 'is-active': accountForm.counterpartySide === 'receivable' && accountForm.type === t }"
                      @click="selectCounterpartyType('receivable', t)"
                    >
                      <span>{{ t }}</span>
                      <small>应收 · 别人欠我</small>
                    </button>
                    <button
                      v-for="t in payableTypeOptions"
                      :key="t"
                      type="button"
                      class="cp-type-btn cp-type-btn--pay"
                      :disabled="Boolean(editingAccount && editingAccount.group === 'asset')"
                      :class="{ 'is-active': accountForm.counterpartySide === 'payable' && accountForm.type === t }"
                      @click="selectCounterpartyType('payable', t)"
                    >
                      <span>{{ t }}</span>
                      <small>应付 · 我欠别人</small>
                    </button>
                  </div>
                </div>

                <div class="cat-modal-name-row">
                  <div class="cat-selected-preview" :title="selectedAccountIconLabel">
                    <AccountIcon class="acc-svg" :icon="accountForm.path" />
                  </div>
                  <label class="field-group cat-modal-name-field">
                    <span class="field-label">{{ accountForm.category === "应收应付" ? "往来主体名称" : "账户名称" }}</span>
                    <input
                      v-model="accountForm.name"
                      type="text"
                      class="ht-input"
                      maxlength="24"
                      :placeholder="accountForm.category === '应收应付' ? '例如：张三、自如租赁、公司差旅、李四' : '例如：支付宝、中信证券、上海交通卡、招商储蓄卡'"
                      autofocus
                    />
                  </label>
                </div>

                <div class="cat-modal-picker-head">
                  <span class="field-label">选择账户图标 · {{ selectedAccountIconLabel }}</span>
                  <span class="cat-modal-picker-hint">主流银行、支付、信用卡、股票理财与交通卡图标</span>
                </div>

                <div class="icon-group-tabs" role="tablist" aria-label="按类型筛选账户图标">
                  <button
                    type="button"
                    role="tab"
                    class="icon-group-tab"
                    :class="{ 'is-active': accountModal.iconGroup === '全部' }"
                    :aria-selected="accountModal.iconGroup === '全部'"
                    @click="accountModal.iconGroup = '全部'"
                  >
                    全部
                  </button>
                  <button
                    v-for="group in accountIconGroups"
                    :key="group.group"
                    type="button"
                    role="tab"
                    class="icon-group-tab"
                    :class="{ 'is-active': accountModal.iconGroup === group.group }"
                    :aria-selected="accountModal.iconGroup === group.group"
                    @click="accountModal.iconGroup = group.group"
                  >
                    {{ group.group }}
                  </button>
                </div>

                <div class="icon-library-scroll icon-library-scroll--compact">
                  <section
                    v-for="group in filteredAccountIconGroups"
                    :key="group.group"
                    class="icon-group-block"
                  >
                    <div class="icon-group-title">{{ group.group }}</div>
                    <div class="icon-library-grid">
                      <button
                        v-for="preset in group.items"
                        :key="preset.icon"
                        type="button"
                        class="icon-library-tile"
                        :class="{ 'is-selected': accountForm.path === preset.icon }"
                        :title="preset.label"
                        @click="accountForm.path = preset.icon"
                      >
                        <AccountIcon class="acc-svg" :icon="preset.icon" />
                        <span class="icon-library-tile__label">{{ preset.label }}</span>
                      </button>
                    </div>
                  </section>
                </div>

                <div class="acc-modal-two-col">
                  <div class="field-group picker-wrap" ref="accFormCurrencyRef">
                    <span class="field-label">账户主货币</span>
                    <button
                      type="button"
                      class="picker-trigger"
                      :class="{ 'is-open': activeDropdown === 'accFormCurrency' }"
                      :aria-expanded="activeDropdown === 'accFormCurrency'"
                      aria-haspopup="listbox"
                      @click="toggleDropdown('accFormCurrency')"
                    >
                      <span class="picker-trigger__main">
                        <BankCard theme="outline" size="15" :stroke-width="3.2" class="picker-icon" />
                        <span>{{ getCurrencyLabel(accountForm.currency) }}</span>
                      </span>
                      <Down
                        theme="outline"
                        size="13"
                        :stroke-width="3.2"
                        class="picker-chevron"
                        :class="{ 'is-rotated': activeDropdown === 'accFormCurrency' }"
                      />
                    </button>

                    <Transition name="picker-pop">
                      <div
                        v-if="activeDropdown === 'accFormCurrency'"
                        class="picker-popover picker-popover--up"
                        role="listbox"
                        aria-label="选择账户主货币"
                      >
                        <button
                          v-for="item in ledger.exchangeRates"
                          :key="item.code"
                          type="button"
                          role="option"
                          class="picker-option"
                          :class="{ 'is-selected': accountForm.currency === item.code }"
                          :aria-selected="accountForm.currency === item.code"
                          @click="
                            accountForm.currency = item.code;
                            activeDropdown = null;
                          "
                        >
                          <span class="picker-option__main">
                            <span class="picker-option__title">{{ item.name }}（{{ item.code }}）</span>
                            <span class="picker-option__sub tnum">
                              1 {{ item.code }} = {{ ledger.convertAmount(1, item.code, ledger.baseCurrency) }} {{ ledger.baseCurrency }}
                            </span>
                          </span>
                          <Check
                            v-if="accountForm.currency === item.code"
                            theme="outline"
                            size="14"
                            :stroke-width="3.5"
                            class="picker-check"
                          />
                        </button>
                      </div>
                    </Transition>
                  </div>

                  <p v-if="editingAccount" class="preview-note">
                    修改主货币不会换算当前余额；已有流水、周期规则、账单或分期的账户不允许更换币种。
                  </p>

                  <label v-if="!editingAccount" class="field-group">
                    <span class="field-label">
                      {{
                        accountForm.category === "信用账户"
                          ? `当前待还欠款（${accountForm.currency}）`
                          : accountForm.category === "应收应付"
                            ? accountForm.counterpartySide === "payable"
                              ? `当前应付金额（${accountForm.currency}）`
                              : `当前应收金额（${accountForm.currency}）`
                            : `初始余额（${accountForm.currency}）`
                      }}
                    </span>
                    <input
                      v-model="accountForm.balanceText"
                      type="number"
                      step="0.01"
                      min="0"
                      class="ht-input tnum"
                      placeholder="0.00"
                    />
                  </label>

                  <label v-if="accountForm.category === '信用账户'" class="field-group">
                    <span class="field-label">授信额度（{{ accountForm.currency }}，可选）</span>
                    <input
                      v-model="accountForm.creditLimitText"
                      type="number"
                      step="0.01"
                      min="0"
                      inputmode="decimal"
                      class="ht-input tnum"
                      placeholder="例如：50000"
                    />
                  </label>

                  <label v-if="accountForm.category === '信用账户'" class="field-group">
                    <span class="field-label">每月还款日（可选）</span>
                    <input v-model="accountForm.repayDay" type="number" min="1" max="31" step="1"
                      inputmode="numeric" class="ht-input tnum" placeholder="1–31，短月按月末" />
                  </label>

                  <div v-if="accountForm.category === '应收应付'" class="field-group">
                    <WalletDateField v-model="accountForm.dueDate" label="预计归还 / 到期日（可选）" />
                  </div>

                  <label class="field-group" :class="{ 'acc-remark-full': !editingAccount }">
                    <span class="field-label">{{ accountForm.category === "应收应付" ? "往来说明" : "备注 / 卡号尾号" }}</span>
                    <input
                      v-model="accountForm.remark"
                      type="text"
                      class="ht-input"
                      maxlength="40"
                      :placeholder="accountForm.category === '应收应付' ? '例如：租房押金退租可退、朋友周转借款' : '例如：尾号 8821、定投账户'"
                    />
                  </label>
                </div>
              </div>

              <p v-if="accountModal.error" class="cat-modal-error">{{ accountModal.error }}</p>

              <div class="cat-modal-footer">
                <button type="button" class="ghost-btn" @click="closeAccountModal">取消</button>
                <button type="submit" class="primary-btn">
                  {{ editingAccount ? "保存修改" : "确认新增" }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
    <dialog
      ref="resetDialog"
      class="reset-dialog"
      aria-labelledby="reset-title"
      @cancel="ledger.resettingWallet && $event.preventDefault()"
    >
      <form class="reset-form" @submit.prevent="confirmReset">
        <h2 id="reset-title">重置所有数据</h2>
        <p>当前数据将被清空，并生成一个空的默认账本。</p>
        <template v-if="!isMockMode">
          <p>默认保留每日备份和恢复前快照。已下载或上传到远端的备份仍可用于恢复。</p>
          <label class="reset-backups">
            <input v-model="resetBackups" type="checkbox" :disabled="ledger.resettingWallet" />
            同时永久删除本地备份和恢复前快照
          </label>
        </template>
        <label class="field-group">
          <span class="field-label">输入「重置」确认</span>
          <input v-model="resetText" class="ht-input" type="text" autocomplete="off" :disabled="ledger.resettingWallet" autofocus />
        </label>
        <p v-if="resetError" role="alert">{{ resetError }}</p>
        <div class="reset-actions">
          <button type="button" class="ghost-btn" :disabled="ledger.resettingWallet" @click="resetDialog?.close()">取消</button>
          <button type="submit" class="ghost-btn reset-trigger" :disabled="resetText !== '重置' || ledger.resettingWallet">
            {{ ledger.resettingWallet ? "正在重置…" : "确认清空" }}
          </button>
        </div>
      </form>
    </dialog>
  </WalletPage>
</template>

<style scoped lang="scss">
.settings-fields {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ht-ink-secondary);
}

.ht-input {
  height: 38px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink);
  font-size: 13.5px;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &::placeholder {
    color: var(--ht-ink-muted);
  }

  &:focus {
    border-color: var(--ht-accent-border);
    box-shadow: 0 0 0 3px rgba(225, 76, 46, 0.08);
  }

  &--compact {
    height: 34px;
    flex: 1;
    min-width: 0;
    font-size: 13px;
  }

  &--inline {
    height: 30px;
    padding: 0 8px;
    font-size: 13px;
    width: 150px;
  }

  &--rate {
    width: 92px;
    height: 32px;
    padding: 0 8px;
    text-align: right;
    font-size: 13px;
    font-weight: 650;
  }

  &--calc {
    font-size: 16px;
    font-weight: 700;
  }
}

/* 去除数字输入上下步进箭头 */
input[type="number"] {
  appearance: textfield;
  -moz-appearance: textfield;

  &::-webkit-outer-spin-button,
  &::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
}

.picker-wrap {
  position: relative;
}

.picker-trigger {
  height: 38px;
  padding: 0 32px 0 12px;
  border-radius: 10px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink);
  font-size: 13.5px;
  font-weight: 500;
  display: flex;
  align-items: center;
  width: 100%;
  cursor: pointer;
  position: relative;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    border-color: var(--ht-line-strong);
  }

  &.is-open {
    border-color: var(--ht-accent-border);
    box-shadow: 0 0 0 3px rgba(225, 76, 46, 0.08);
  }
}

.picker-trigger__main {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.picker-icon {
  color: var(--ht-ink-secondary);
  display: inline-flex;
}

.picker-chevron {
  position: absolute;
  right: 11px;
  color: var(--ht-ink-muted);
  pointer-events: none;
  display: inline-flex;
  transition: transform 0.16s ease;

  &.is-rotated {
    transform: rotate(180deg);
    color: var(--ht-accent);
  }
}

.picker-popover {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 6px);
  max-height: 240px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  padding: 6px;
  border-radius: 13px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  box-shadow: var(--ht-shadow-float);
  z-index: 30;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.picker-option {
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  cursor: pointer;
  text-align: left;
  transition: background 0.12s ease;

  &:hover {
    background: var(--ht-surface-subtle);
  }

  &.is-selected {
    background: var(--ht-accent-soft);

    .picker-option__title {
      color: var(--ht-accent);
      font-weight: 650;
    }
  }
}

.picker-option__main {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.picker-option__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--ht-ink);
}

.picker-option__sub {
  font-size: 11px;
  color: var(--ht-ink-muted);
}

.picker-check {
  color: var(--ht-accent);
  display: inline-flex;
  flex: none;
}

.ht-switch {
  position: relative;
  width: 38px;
  height: 22px;
  padding: 2px;
  border: 0;
  border-radius: var(--ht-radius-pill);
  background: #dcdfe6;
  cursor: pointer;
  flex: none;
  transition: background 0.18s ease;

  &.is-on {
    background: var(--ht-money-income);
  }
}

.ht-switch__thumb {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(20, 21, 24, 0.18);
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);

  .ht-switch.is-on & {
    transform: translateX(16px);
  }
}

.preview-amounts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.preview-chip {
  padding: 11px 12px;
  border-radius: 12px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.preview-chip__label {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.preview-chip__val {
  font-size: 15px;
  font-weight: 700;

  &.amt-expense { color: var(--ht-money-expense); }
  &.amt-income { color: var(--ht-money-income); }
  &.amt-transfer { color: var(--ht-money-transfer); }
  &.amt-repay { color: var(--ht-money-repay); }
}

.preview-block {
  display: flex;
  flex-direction: column;
  gap: 8px;

  h3 {
    font-size: 13px;
    font-weight: 650;
    color: var(--ht-ink-secondary);
  }
}

.preview-week {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  text-align: center;

  span {
    padding: 6px 0;
    border-radius: 8px;
    background: var(--ht-surface-subtle);
    font-size: 12px;
    font-weight: 500;
    color: var(--ht-ink-secondary);

    &.is-first {
      background: var(--ht-accent-soft);
      color: var(--ht-accent);
      font-weight: 700;
    }
  }
}

.preview-status-row {
  padding: 10px 2px;
  font-size: 13px;
  color: var(--ht-ink);
}

.status-tag {
  font-size: 11.5px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-muted);

  &.is-active {
    background: var(--ht-money-income-bg);
    color: #218f6a;
  }
}

.preview-note {
  padding-top: 12px;
  border-top: 1px solid var(--ht-line);
  font-size: 12px;
  color: var(--ht-ink-muted);
  line-height: 1.5;
}

/* ── 按钮体系 ── */
.primary-btn {
  height: 36px;
  padding: 0 14px;
  border: 0;
  border-radius: 10px;
  background: var(--ht-accent);
  color: #ffffff;
  font-size: 13px;
  font-weight: 650;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: filter 0.15s ease;

  &:hover {
    filter: brightness(0.95);
  }

  &--compact {
    height: 34px;
    padding: 0 12px;
    font-size: 12.5px;
    white-space: nowrap;
  }
}

.ghost-btn {
  height: 30px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;

  &:hover {
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
    background: var(--ht-surface-subtle);
  }

  &--xs {
    height: 28px;
    padding: 0 9px;
    font-size: 11.5px;
  }
}

.icon-action {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ht-ink-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;

  &:hover:not(:disabled) {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }

  &.is-danger:hover:not(:disabled) {
    background: var(--ht-money-expense-bg);
    color: var(--ht-money-expense);
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}

.inline-notice {
  padding: 8px 11px;
  border-radius: 9px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  font-size: 12px;
  color: var(--ht-ink-secondary);

  &--compact {
    padding: 5px 10px;
  }
}

/* ── 账本管理行 ── */
.book-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 14px 4px;
}

.book-row__main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.is-current-box {
  background: var(--ht-accent-soft);
  border-color: var(--ht-accent-border);
}

.book-row__info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.book-row__title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;

  strong {
    font-size: 14px;
    font-weight: 650;
    color: var(--ht-ink);
  }
}

.mini-pill {
  padding: 1px 7px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  font-size: 11px;
  font-weight: 600;
  color: var(--ht-ink-secondary);
}

.current-badge {
  padding: 1px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-money-income-bg);
  color: #218f6a;
  font-size: 11px;
  font-weight: 650;
}

.book-row__desc {
  font-size: 12.5px;
  color: var(--ht-ink-secondary);
}

.book-row__stats {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.book-row__actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* ── 分类管理 ── */
.cat-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.cat-book-picker {
  width: 220px;
}

.tone-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-right: 5px;
  vertical-align: middle;

  &--expense { background: var(--ht-money-expense); }
  &--income { background: var(--ht-money-income); }
}

.cat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  align-items: start;
}

.cat-sub-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.cat-parent-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 10px 10px 12px;
  border-radius: 11px;
  border: 1px solid transparent;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;

  &:hover {
    background: var(--ht-surface-subtle);
  }

  &.is-selected {
    background: #f4f5f8;
    border-color: #e3e6ee;
  }

  &.is-selected.is-expense-tone {
    box-shadow: inset 3px 0 0 var(--ht-money-expense);

    .cat-icon-box {
      border-color: rgba(232, 128, 123, 0.28);
    }

    .cat-parent-row__meta strong {
      color: var(--ht-money-expense);
    }
  }

  &.is-selected.is-income-tone {
    box-shadow: inset 3px 0 0 var(--ht-money-income);

    .cat-icon-box {
      border-color: rgba(108, 223, 183, 0.36);
    }

    .cat-parent-row__meta strong {
      color: #218f6a;
    }
  }
}

.cat-parent-row__left,
.cat-sub-row__left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.cat-icon-box {
  width: 34px;
  height: 34px;
}

.sub-icon-box {
  width: 30px;
  height: 30px;
  border-radius: 9px;
}

.cat-parent-row__meta {
  display: flex;
  flex-direction: column;
  gap: 1px;

  strong {
    font-size: 13.5px;
    font-weight: 650;
    color: var(--ht-ink);
  }

  span {
    font-size: 11.5px;
    color: var(--ht-ink-muted);
  }
}

.cat-parent-row__actions,
.cat-sub-row__actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.cat-sub-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 6px;
}

.cat-sub-name {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--ht-ink);
}

/* ── 分类新增/编辑卡片弹窗 ── */
.cat-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 950;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(20, 24, 31, 0.36);
  backdrop-filter: blur(4px);
}

.cat-modal-card {
  width: min(520px, 100%);
  max-height: min(680px, 88vh);
  display: flex;
  flex-direction: column;
  padding: 22px 24px 20px;
  border-radius: 20px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  box-shadow: var(--ht-shadow-float);

  &--wide {
    width: min(560px, 100%);
    max-height: min(760px, 90vh);
  }
}

.acc-head-actions {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.acc-svg {
  width: 20px;
  height: 20px;
  display: block;
  flex: none;
}

.acc-modal-scroll-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  padding-right: 2px;
}

.acc-modal-two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.acc-remark-full {
  grid-column: 1 / -1;
}

.picker-popover--up {
  top: auto;
  bottom: calc(100% + 6px);
  max-height: 210px;
  overflow-y: auto;
}

.cat-modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--ht-line);
}

.cat-modal-title {
  margin: 0;
  font-size: 17px;
  font-weight: 650;
  color: var(--ht-ink);
}

.cat-modal-sub {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--ht-ink-muted);
}

.cat-modal-close {
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--ht-ink-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }
}

.cat-modal-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-top: 16px;
  min-height: 0;
}

.cat-modal-name-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.cat-selected-preview {
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: 12px;
  border: 1px solid var(--ht-line-strong);
  background: var(--ht-surface-subtle);
  display: grid;
  place-items: center;
}

.cat-modal-name-field {
  flex: 1;
  min-width: 0;
}

.cat-modal-picker-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
}

.cat-modal-picker-hint {
  font-size: 11px;
  color: var(--ht-ink-muted);
}

.icon-group-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.icon-group-tab {
  height: 28px;
  padding: 0 11px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }

  &.is-active {
    background: var(--ht-ink);
    border-color: var(--ht-ink);
    color: #ffffff;
    font-weight: 600;
  }
}

.icon-library-scroll {
  max-height: 280px;
  overflow-y: auto;
  padding: 12px;
  border-radius: 14px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  display: flex;
  flex-direction: column;
  gap: 14px;

  &--compact {
    flex: none;
    max-height: 210px;
  }
}

.icon-group-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.icon-group-title {
  font-size: 11.5px;
  font-weight: 650;
  color: var(--ht-ink-muted);
}

.icon-library-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
}

.icon-library-tile {
  padding: 9px 4px 7px;
  border-radius: 11px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, transform 0.12s ease;

  &:hover {
    border-color: var(--ht-line-strong);
    background: #ffffff;
    transform: translateY(-1px);
  }

  &.is-selected {
    border-color: #4b5563;
    background: #ffffff;
    box-shadow: 0 0 0 2px rgba(75, 85, 99, 0.14);

    .icon-library-tile__label {
      color: var(--ht-ink);
      font-weight: 650;
    }
  }
}

.icon-library-tile__label {
  font-size: 10.5px;
  color: var(--ht-ink-secondary);
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.cat-modal-error {
  margin: 0;
  font-size: 12px;
  color: var(--ht-money-expense);
  font-weight: 500;
}

.cat-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.18s ease;

  .cat-modal-card {
    transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
  }
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;

  .cat-modal-card {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
}

.type-pill {
  padding: 3px 9px;
  border-radius: var(--ht-radius-pill);
  font-size: 11.5px;
  font-weight: 650;

  &--expense {
    background: var(--ht-money-expense-bg);
    color: var(--ht-money-expense);
  }

  &--income {
    background: var(--ht-money-income-bg);
    color: #218f6a;
  }
}

/* ── 汇率管理 ── */
.rate-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.rate-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 13px 2px;
}

.rate-row__identity {
  display: flex;
  align-items: center;
  gap: 12px;
}

.currency-badge {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  font-size: 13px;
  font-weight: 700;
  color: var(--ht-ink);
  display: grid;
  place-items: center;
  flex: none;
}

.rate-row__meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rate-row__title-line {
  display: flex;
  align-items: center;
  gap: 6px;

  strong {
    font-size: 13.5px;
    font-weight: 700;
    color: var(--ht-ink);
  }

  span {
    font-size: 12.5px;
    color: var(--ht-ink-secondary);
  }
}

.source-pill {
  padding: 1px 7px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  font-size: 11px;
  font-weight: 600;
  color: var(--ht-ink-muted);

  &.is-custom {
    background: rgba(109, 89, 254, 0.1);
    color: var(--ht-money-transfer);
  }
}

.rate-row__sub {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.rate-row__editor,
.rate-add-row {
  display: flex;
  align-items: center;
  gap: 7px;
}

.rate-add-row {
  margin-top: 12px;
  flex-wrap: wrap;
}

.rate-code-input {
  width: 76px;
  text-transform: uppercase;
}

.rate-eq,
.rate-unit {
  font-size: 12px;
  color: var(--ht-ink-secondary);
}

.rate-locked {
  width: 92px;
  height: 32px;
  padding: 0 8px;
  border-radius: 9px;
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-muted);
  font-size: 13px;
  font-weight: 650;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
}

.calc-box {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.calc-pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 10px;
  align-items: end;
}

.swap-circle {
  width: 34px;
  height: 34px;
  margin-bottom: 2px;
  border-radius: 50%;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease;

  &:hover {
    color: var(--ht-money-transfer);
    border-color: rgba(109, 89, 254, 0.45);
  }
}

.calc-result-card {
  padding: 14px 16px;
  border-radius: 13px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.calc-result-card__label {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.calc-result-card__val {
  font-size: 22px;
  font-weight: 700;
  color: var(--ht-money-transfer);
}

.calc-result-card__sub {
  font-size: 12px;
  color: var(--ht-ink-secondary);
}

.book-rate-text {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ht-ink-secondary);
}

.acc-currency-picker {
  width: 132px;
}

.picker-trigger--compact {
  height: 30px;
  padding: 0 26px 0 10px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 600;
}

.picker-popover--right {
  left: auto;
  right: 0;
  width: 210px;
}

.acc-name-row {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}

.acc-name-input {
  flex: 1;
  min-width: 0;
}

.icon-picker-trigger--tall {
  height: 38px;
  margin-top: 6px;
}

.acc-bal-inline {
  font-weight: 700;

  &.is-cash {
    color: var(--ht-money-income);
  }

  &.is-credit {
    color: var(--ht-money-expense);
  }
}

.tag-color-badge {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid transparent;
  display: grid;
  place-items: center;
  flex: none;
}

.tag-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;
}

.tag-swatch-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tag-swatch-btn {
  width: 30px;
  height: 30px;
  padding: 3px;
  border-radius: 50%;
  border: 1.5px solid var(--ht-line);
  background: var(--ht-surface);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: border-color 0.14s ease, transform 0.14s ease;

  &:hover {
    transform: scale(1.06);
  }

  &.is-selected {
    border-color: var(--swatch);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--swatch) 20%, transparent);
  }
}

.tag-swatch-core {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: var(--swatch);
}

.tag-preview-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: 11px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
}

.tag-preview-pill {
  height: 26px;
  padding: 0 10px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid;
  font-size: 12px;
  font-weight: 650;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.picker-pop-enter-active,
.picker-pop-leave-active {
  transition: opacity 0.14s ease, transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
}

.picker-pop-enter-from,
.picker-pop-leave-to {
  opacity: 0;
  transform: translateY(4px) scale(0.98);
}

@media (max-width: 900px) {
  .cat-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .calc-pair {
    grid-template-columns: 1fr;
  }

  .swap-circle {
    justify-self: center;
  }

  .cat-book-picker {
    width: 100%;
  }

  .icon-library-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .icon-library-scroll--compact .icon-library-tile__label {
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: center;
  }

  .acc-modal-two-col {
    grid-template-columns: 1fr;
  }
}

.settings-tabs {
  flex-wrap: wrap;
  max-width: 100%;
}

.reset-start {
  align-self: flex-start;
}

.reset-trigger {
  color: var(--ht-accent);
  border-color: currentColor;
}

.reset-dialog {
  width: min(420px, calc(100vw - 32px));
  box-sizing: border-box;
  padding: 24px;
  border: 1px solid var(--ht-line);
  border-radius: 14px;
  color: var(--ht-ink);
  background: var(--ht-surface);

  &::backdrop {
    background: rgba(20, 21, 24, 0.3);
  }
}

.reset-form {
  display: grid;
  gap: 12px;

  h2, p {
    margin: 0;
  }

  p {
    color: var(--ht-ink-secondary);
  }
}

.reset-backups {
  display: flex;
  align-items: center;
  gap: 8px;
  input { accent-color: var(--ht-accent); }
}

.reset-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.counterparty-type-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.cp-type-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;

  small {
    font-size: 11px;
    font-weight: 500;
    color: var(--ht-ink-muted);
  }

  &:disabled {
    opacity: 0.45;
    cursor: default;
  }

  &--recv.is-active {
    border-color: rgba(108, 223, 183, 0.65);
    background: var(--ht-money-income-bg);
    color: var(--ht-money-income-ink);

    small { color: var(--ht-money-income-ink); }
  }

  &--pay.is-active {
    border-color: rgba(232, 128, 123, 0.6);
    background: var(--ht-money-expense-bg);
    color: var(--ht-money-expense);

    small { color: var(--ht-money-expense); }
  }
}
</style>
