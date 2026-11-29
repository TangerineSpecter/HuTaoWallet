import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { assetsList } from "@/views/main/components/assetsData";

export type RecordType = 0 | 1 | 2 | 3; // 0: 支出, 1: 收入, 2: 转账, 3: 还款

export interface LedgerTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  category: string;
  name: string;
  remark: string;
  account: string;
  amount: number;
  type: RecordType;
  icon: string;
}

export interface LedgerReminder {
  id: string;
  bank: string;
  icon: string;
  statementLabel: string;
  dueLabel: string;
  urgencyText: string;
  urgent: boolean;
  amount: number;
  paid: boolean;
}

export interface QuickTemplate {
  id: string;
  label: string;
  category: string;
  name: string;
  amount: number;
  account: string;
  type: RecordType;
  icon: string;
}

const initialTransactions: LedgerTransaction[] = [
  {
    id: "tx-1",
    date: "2026-11-29",
    category: "娱乐",
    name: "原神氪金",
    remark: "微信钱包 · 胡桃命座",
    account: "微信钱包",
    amount: 648,
    type: 0,
    icon: "#icon-youxi",
  },
  {
    id: "tx-2",
    date: "2026-11-29",
    category: "餐饮",
    name: "请胡桃吃饭",
    remark: "微信钱包 · 琉璃亭晚餐",
    account: "微信钱包",
    amount: 268.5,
    type: 0,
    icon: "#icon-canyin",
  },
  {
    id: "tx-3",
    date: "2026-11-28",
    category: "转账",
    name: "日常转账",
    remark: "招商银行 3935 转给 胡桃",
    account: "招商银行",
    amount: 1314,
    type: 2,
    icon: "#icon-zhuanzhang",
  },
  {
    id: "tx-4",
    date: "2026-11-26",
    category: "住房",
    name: "11 月房租与物业",
    remark: "招商银行 储蓄卡 3935",
    account: "招商银行",
    amount: 3200,
    type: 0,
    icon: "#icon-chuang",
  },
  {
    id: "tx-5",
    date: "2026-11-25",
    category: "餐饮",
    name: "手冲咖啡与下午茶",
    remark: "微信钱包 · 工作室楼下",
    account: "微信钱包",
    amount: 58,
    type: 0,
    icon: "#icon-xiawucha",
  },
  {
    id: "tx-6",
    date: "2026-11-24",
    category: "还款",
    name: "账单还款",
    remark: "微信钱包 还款 钟离",
    account: "微信钱包",
    amount: 1200,
    type: 3,
    icon: "#icon-duizhangdan",
  },
  {
    id: "tx-7",
    date: "2026-11-22",
    category: "交通",
    name: "机场快线与打车",
    remark: "中信银行 储蓄卡 6423",
    account: "中信银行",
    amount: 186,
    type: 0,
    icon: "#icon-chuzuche",
  },
  {
    id: "tx-8",
    date: "2026-11-20",
    category: "宠物",
    name: "主粮与猫砂补货",
    remark: "招商银行 储蓄卡 3935",
    account: "招商银行",
    amount: 420,
    type: 0,
    icon: "#icon-chongwu",
  },
  {
    id: "tx-9",
    date: "2026-11-18",
    category: "兼职",
    name: "设计咨询结款",
    remark: "招商银行 储蓄卡 3935",
    account: "招商银行",
    amount: 1800,
    type: 1,
    icon: "#icon-chongqianbao",
  },
  {
    id: "tx-10",
    date: "2026-11-15",
    category: "日用品",
    name: "家居洗护采购",
    remark: "微信钱包 · 商超",
    account: "微信钱包",
    amount: 312.5,
    type: 0,
    icon: "#icon-xiyuyongpin",
  },
  {
    id: "tx-11",
    date: "2026-11-10",
    category: "工资",
    name: "11 月薪资入账",
    remark: "招商银行 储蓄卡 3935",
    account: "招商银行",
    amount: 12500,
    type: 1,
    icon: "#icon-chongqianbao",
  },
  {
    id: "tx-12",
    date: "2026-11-08",
    category: "餐饮",
    name: "周末聚餐",
    remark: "中信银行 储蓄卡 6423",
    account: "中信银行",
    amount: 540,
    type: 0,
    icon: "#icon-canyin",
  },
  {
    id: "tx-13",
    date: "2026-11-04",
    category: "通信",
    name: "手机宽带月租",
    remark: "微信钱包 自动扣款",
    account: "微信钱包",
    amount: 129,
    type: 0,
    icon: "#icon-WiFi",
  },
  {
    id: "tx-14",
    date: "2026-11-02",
    category: "餐饮",
    name: "早餐与通勤简餐",
    remark: "微信钱包",
    account: "微信钱包",
    amount: 84,
    type: 0,
    icon: "#icon-zaocan",
  },
];

const initialReminders: LedgerReminder[] = [
  {
    id: "rem-1",
    bank: "中信银行信用卡",
    icon: "#icon-zhongxinyinhang",
    statementLabel: "出账日 11月10日",
    dueLabel: "到期还款日 11月30日",
    urgencyText: "明天需还款",
    urgent: true,
    amount: 2480,
    paid: false,
  },
  {
    id: "rem-2",
    bank: "工商银行房贷专户",
    icon: "#icon-gongshangyinhang",
    statementLabel: "周期自动扣款",
    dueLabel: "扣款日 12月05日",
    urgencyText: "6 天后扣款",
    urgent: false,
    amount: 3200,
    paid: false,
  },
];

export const quickTemplates: QuickTemplate[] = [
  {
    id: "tpl-coffee",
    label: "日常咖啡",
    category: "餐饮",
    name: "手冲咖啡",
    amount: 32,
    account: "微信钱包",
    type: 0,
    icon: "#icon-xiawucha",
  },
  {
    id: "tpl-lunch",
    label: "工作日午餐",
    category: "餐饮",
    name: "工作午餐",
    amount: 45,
    account: "微信钱包",
    type: 0,
    icon: "#icon-canyin",
  },
  {
    id: "tpl-taxi",
    label: "加班打车",
    category: "交通",
    name: "打车回家",
    amount: 38,
    account: "中信银行",
    type: 0,
    icon: "#icon-chuzuche",
  },
  {
    id: "tpl-game",
    label: "月卡续费",
    category: "娱乐",
    name: "小月卡续费",
    amount: 30,
    account: "微信钱包",
    type: 0,
    icon: "#icon-youxi",
  },
];

export const categoryMetaList = [
  { name: "餐饮", icon: "#icon-canyin", type: 0 as RecordType },
  { name: "住房", icon: "#icon-chuang", type: 0 as RecordType },
  { name: "交通", icon: "#icon-chuzuche", type: 0 as RecordType },
  { name: "娱乐", icon: "#icon-youxi", type: 0 as RecordType },
  { name: "宠物", icon: "#icon-chongwu", type: 0 as RecordType },
  { name: "日用品", icon: "#icon-xiyuyongpin", type: 0 as RecordType },
  { name: "通信", icon: "#icon-WiFi", type: 0 as RecordType },
  { name: "工资", icon: "#icon-chongqianbao", type: 1 as RecordType },
  { name: "兼职", icon: "#icon-chongqianbao", type: 1 as RecordType },
  { name: "转账", icon: "#icon-zhuanzhang", type: 2 as RecordType },
  { name: "还款", icon: "#icon-duizhangdan", type: 3 as RecordType },
];

export const useLedgerStore = defineStore("ledger", () => {
  const { assetsData } = assetsList();
  const accounts = ref(
    assetsData.map((item, idx) => ({
      id: `acc-${idx + 1}`,
      ...item,
    }))
  );
  const creditDebt = ref(2480);
  const monthlyBudget = ref(8000);
  const currentBook = ref("默认账本");
  const books = ["默认账本", "旅行基金", "宠物专项"];

  const searchQuery = ref("");
  const selectedDate = ref<string | null>(null);
  const recordModalOpen = ref(false);
  const recordPreset = ref<Partial<LedgerTransaction> | null>(null);
  const sidebarCollapsed = ref(false);

  const transactions = ref<LedgerTransaction[]>([...initialTransactions]);
  const reminders = ref<LedgerReminder[]>([...initialReminders]);

  const totalAssets = computed(() =>
    accounts.value.reduce((sum, item) => sum + item.balance, 0)
  );
  const netWorth = computed(() => totalAssets.value - creditDebt.value);

  const monthlyExpense = computed(() =>
    transactions.value
      .filter((t) => t.type === 0 && t.date.startsWith("2026-11"))
      .reduce((sum, t) => sum + t.amount, 0)
  );

  const monthlyIncome = computed(() =>
    transactions.value
      .filter((t) => t.type === 1 && t.date.startsWith("2026-11"))
      .reduce((sum, t) => sum + t.amount, 0)
  );

  const remainingBudget = computed(() =>
    Math.max(0, monthlyBudget.value - monthlyExpense.value)
  );

  const budgetUsedPercent = computed(() => {
    if (monthlyBudget.value <= 0) return 0;
    return Math.min(100, Math.round((monthlyExpense.value / monthlyBudget.value) * 100));
  });

  const savingsRate = computed(() => {
    if (monthlyIncome.value <= 0) return 0;
    return Math.max(
      0,
      Math.round(((monthlyIncome.value - monthlyExpense.value) / monthlyIncome.value) * 100)
    );
  });

  const categoryBreakdown = computed(() => {
    const map = new Map<string, number>();
    for (const tx of transactions.value) {
      if (tx.type !== 0 || !tx.date.startsWith("2026-11")) continue;
      map.set(tx.category, (map.get(tx.category) || 0) + tx.amount);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
      .sort((a, b) => b.value - a.value);
  });

  const dailyCashflowSeries = computed(() => {
    const days: { date: string; day: string; expense: number; income: number }[] = [];
    const expenseMap = new Map<string, number>();
    const incomeMap = new Map<string, number>();
    for (const tx of transactions.value) {
      if (!tx.date.startsWith("2026-11")) continue;
      if (tx.type === 0) {
        expenseMap.set(tx.date, (expenseMap.get(tx.date) || 0) + tx.amount);
      } else if (tx.type === 1) {
        incomeMap.set(tx.date, (incomeMap.get(tx.date) || 0) + tx.amount);
      }
    }
    const expenseBaseline: Record<number, number> = {
      1: 95, 3: 142, 5: 79, 6: 168, 7: 230, 9: 64, 11: 118, 12: 265, 13: 88,
      14: 190, 16: 112, 17: 74, 19: 156, 21: 215, 23: 92, 27: 145,
    };
    for (let d = 1; d <= 29; d++) {
      const dd = String(d).padStart(2, "0");
      const dateStr = `2026-11-${dd}`;
      const actualExpense = expenseMap.get(dateStr) || 0;
      const actualIncome = incomeMap.get(dateStr) || 0;
      days.push({
        date: dateStr,
        day: `${d}日`,
        expense: actualExpense > 0 ? Number(actualExpense.toFixed(2)) : (expenseBaseline[d] || 48),
        income: Number(actualIncome.toFixed(2)),
      });
    }
    return days;
  });

  function openRecordModal(preset?: Partial<LedgerTransaction>) {
    recordPreset.value = preset || null;
    recordModalOpen.value = true;
  }

  function closeRecordModal() {
    recordModalOpen.value = false;
    recordPreset.value = null;
  }

  function addTransaction(payload: Omit<LedgerTransaction, "id">) {
    const newTx: LedgerTransaction = {
      ...payload,
      id: `tx-${Date.now()}`,
    };
    transactions.value.unshift(newTx);

    const targetAccount = accounts.value.find((a) => a.name === payload.account);
    if (targetAccount) {
      if (payload.type === 0 || payload.type === 3) {
        targetAccount.balance = Number((targetAccount.balance - payload.amount).toFixed(2));
      } else if (payload.type === 1) {
        targetAccount.balance = Number((targetAccount.balance + payload.amount).toFixed(2));
      }
    }
  }

  function toggleReminderPaid(id: string) {
    const target = reminders.value.find((r) => r.id === id);
    if (target) {
      target.paid = !target.paid;
    }
  }

  function toggleSelectedDate(dateStr: string) {
    selectedDate.value = selectedDate.value === dateStr ? null : dateStr;
  }

  return {
    accounts,
    creditDebt,
    monthlyBudget,
    currentBook,
    books,
    searchQuery,
    selectedDate,
    recordModalOpen,
    recordPreset,
    sidebarCollapsed,
    transactions,
    reminders,
    totalAssets,
    netWorth,
    monthlyExpense,
    monthlyIncome,
    remainingBudget,
    budgetUsedPercent,
    savingsRate,
    categoryBreakdown,
    dailyCashflowSeries,
    openRecordModal,
    closeRecordModal,
    addTransaction,
    toggleReminderPaid,
    toggleSelectedDate,
  };
});
