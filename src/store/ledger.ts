import { diffRecords, keepLaterEdits } from "@/store/walletChanges";
import { defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import api from "@/api/api";
import { isMockMode } from "@/mock";
import { daysUntil, monthlyDueDate, runPeriodicRules, shiftMonth, type PeriodicRule } from "../../server/src/walletSchedule";
import { nextMonthlyDate, statementProgress, type CreditBilling, type CreditStatement } from "@/utils/creditBilling";
import { walletToday } from "@/utils/walletDate";
import { billingRules } from "@/views/walletDemoData";
import { allAccountIconPresets } from "@/components/wallet/accountIcons";
import { allCategoryIconPresets } from "@/components/wallet/categoryIcons";
import { MONEY_COLORS } from "@/styles/moneyColors";
import { assetsList } from "@/views/main/components/assetsData";
import { convertToAccountCents, currencyUnitCents, toAccountCents, transferCreditCents, type TransferExchange } from "../../server/src/walletMoney";

export type RecordType = 0 | 1 | 2 | 3; // 0: 支出, 1: 收入, 2: 转账, 3: 还款

export interface LedgerTransaction {
  id: string;
  book?: string;
  date: string; // YYYY-MM-DD
  category: string;
  subCategory?: string;
  tags?: string[];
  name: string;
  remark: string;
  account: string;
  toAccount?: string;
  debtAccount?: string;
  amount: number;
  currency?: CurrencyCode;
  originalAmount?: number;
  originalCurrency?: CurrencyCode;
  exchangeRate?: number; // 1 unit of originalCurrency in currency
  transferExchange?: TransferExchange;
  balanceAdjustment?: "balance-only" | "cash-flow";
  type: RecordType;
  icon: string;
  occurrence?: string;
  balanceEffects?: BalanceEffect[];
  repaymentRequestedCents?: number;
}

interface BalanceEffect {
  accountId: string;
  cents: number;
  rateFromEntry?: number;
}

export interface LedgerTag {
  id: string;
  name: string;
  color: string;
  description?: string;
}

export type AccountCategory = "资金账户" | "信用账户" | "充值账户" | "理财账户";

export interface AssetAccount {
  id: string;
  name: string;
  remark: string;
  path: string;
  type: "电子钱包" | "储蓄卡" | "充值账户" | "理财账户";
  category: "资金账户" | "充值账户" | "理财账户";
  balance: number;
  currency: CurrencyCode;
  money?: string;
}

export interface DebtAccount {
  id: string;
  name: string;
  remark: string;
  path: string;
  category: "信用账户";
  repayDay?: number;
  repayTrackedOn?: string;
  billing?: CreditBilling;
  balance: number;
  currency: CurrencyCode;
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
  currency?: CurrencyCode;
  creditAccount?: string;
  ruleId?: string;
  occurrenceMonth?: string;
}

export interface QuickTemplate {
  id: string;
  label: string;
  category: string;
  subCategory: string;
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
    subCategory: "游戏充值",
    tags: ["胡桃相关", "冲动消费"],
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
    subCategory: "正餐聚会",
    tags: ["聚会请客", "胡桃相关"],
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
    subCategory: "账户互转",
    name: "日常转账",
    remark: "招商银行 3935 转给 胡桃",
    account: "招商银行",
    toAccount: "微信钱包",
    amount: 1314,
    type: 2,
    icon: "#icon-zhuanzhang",
  },
  {
    id: "tx-15",
    date: "2026-11-27",
    category: "餐饮",
    subCategory: "水果零食",
    tags: ["日常必需"],
    name: "鲜果与零食采购",
    remark: "微信钱包 · 盒马生鲜",
    account: "微信钱包",
    amount: 62,
    type: 0,
    icon: "#icon-canyin",
  },
  {
    id: "tx-4",
    date: "2026-11-26",
    category: "住房",
    subCategory: "房租月供",
    tags: ["日常必需"],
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
    subCategory: "咖啡茶饮",
    tags: ["日常必需"],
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
    subCategory: "信用卡还款",
    name: "账单还款",
    remark: "微信钱包 还款 钟离",
    account: "微信钱包",
    debtAccount: "招商银行信用卡",
    amount: 1200,
    type: 3,
    icon: "#icon-duizhangdan",
  },
  {
    id: "tx-16",
    date: "2026-11-23",
    category: "餐饮",
    subCategory: "外卖夜宵",
    name: "加班烧烤外卖",
    remark: "微信钱包 · 外卖平台",
    account: "微信钱包",
    amount: 76,
    type: 0,
    icon: "#icon-canyin",
  },
  {
    id: "tx-7",
    date: "2026-11-22",
    category: "交通",
    subCategory: "机场高铁",
    tags: ["可报销", "日常必需"],
    name: "机场快线与打车",
    remark: "中信银行 储蓄卡 6423",
    account: "中信银行",
    amount: 186,
    type: 0,
    icon: "#icon-chuzuche",
  },
  {
    id: "tx-17",
    date: "2026-11-21",
    category: "理财",
    subCategory: "货币基金",
    name: "余额理财周收益",
    remark: "招商银行 · 稳健活期",
    account: "招商银行",
    amount: 185,
    type: 1,
    icon: "#icon-chongqianbao",
  },
  {
    id: "tx-8",
    date: "2026-11-20",
    category: "宠物",
    subCategory: "主粮零食",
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
    subCategory: "设计咨询",
    tags: ["可报销"],
    name: "设计咨询结款",
    remark: "招商银行 储蓄卡 3935",
    account: "招商银行",
    amount: 1800,
    type: 1,
    icon: "#icon-chongqianbao",
  },
  {
    id: "tx-18",
    date: "2026-11-16",
    category: "餐饮",
    subCategory: "咖啡茶饮",
    name: "桂花乌龙拿铁",
    remark: "微信钱包 · 午后提神",
    account: "微信钱包",
    amount: 34,
    type: 0,
    icon: "#icon-xiawucha",
  },
  {
    id: "tx-10",
    date: "2026-11-15",
    category: "日用品",
    subCategory: "洗护清洁",
    name: "家居洗护采购",
    remark: "微信钱包 · 商超",
    account: "微信钱包",
    amount: 312.5,
    type: 0,
    icon: "#icon-xiyuyongpin",
  },
  {
    id: "tx-19",
    date: "2026-11-13",
    category: "交通",
    subCategory: "地铁公交",
    name: "本周通勤地铁卡充值",
    remark: "微信钱包 · 乘车码",
    account: "微信钱包",
    amount: 45,
    type: 0,
    icon: "#icon-chuzuche",
  },
  {
    id: "tx-11",
    date: "2026-11-10",
    category: "工资",
    subCategory: "基本薪资",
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
    subCategory: "正餐聚会",
    name: "周末聚餐",
    remark: "中信银行 储蓄卡 6423",
    account: "中信银行",
    amount: 540,
    type: 0,
    icon: "#icon-canyin",
  },
  {
    id: "tx-20",
    date: "2026-11-06",
    category: "娱乐",
    subCategory: "影音会员",
    tags: ["自动续费"],
    name: "音乐与视频联名会员",
    remark: "微信钱包 · 自动续费",
    account: "微信钱包",
    amount: 45,
    type: 0,
    icon: "#icon-youxi",
  },
  {
    id: "tx-13",
    date: "2026-11-04",
    category: "通信",
    subCategory: "手机话费",
    tags: ["自动续费", "日常必需"],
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
    subCategory: "日常简餐",
    name: "早餐与通勤简餐",
    remark: "微信钱包",
    account: "微信钱包",
    amount: 84,
    type: 0,
    icon: "#icon-zaocan",
  },
  {
    id: "tx-trv-1",
    book: "旅行基金",
    date: "2026-11-26",
    category: "交通",
    subCategory: "机票高铁",
    tags: ["可报销"],
    name: "京都往返机票",
    remark: "招商银行 · 原币 ¥48,000 JPY",
    account: "招商银行",
    amount: 2313.6,
    currency: "CNY",
    originalAmount: 48000,
    originalCurrency: "JPY",
    type: 0,
    icon: "#icon-chuzuche",
  },
  {
    id: "tx-trv-2",
    book: "旅行基金",
    date: "2026-11-27",
    category: "住宿",
    subCategory: "温泉旅馆",
    tags: ["聚会请客"],
    name: "岚山温泉旅馆两晚",
    remark: "招商银行 · 原币 ¥36,000 JPY",
    account: "招商银行",
    amount: 1735.2,
    currency: "CNY",
    originalAmount: 36000,
    originalCurrency: "JPY",
    type: 0,
    icon: "#icon-chuang",
  },
  {
    id: "tx-trv-3",
    book: "旅行基金",
    date: "2026-11-28",
    category: "餐饮",
    subCategory: "特色正餐",
    name: "怀石料理与茶室",
    remark: "微信钱包",
    account: "微信钱包",
    amount: 640,
    type: 0,
    icon: "#icon-canyin",
  },
  {
    id: "tx-trv-4",
    book: "旅行基金",
    date: "2026-11-15",
    category: "经费",
    subCategory: "预算拨入",
    name: "旅行专项预算拨入",
    remark: "招商银行",
    account: "招商银行",
    amount: 6000,
    type: 1,
    icon: "#icon-chongqianbao",
  },
  {
    id: "tx-pet-1",
    book: "宠物专项",
    date: "2026-11-24",
    category: "主粮零食",
    subCategory: "进口猫粮",
    tags: ["日常必需"],
    name: "烘焙猫粮囤货",
    remark: "微信钱包 · 宠爱商店",
    account: "微信钱包",
    amount: 468,
    type: 0,
    icon: "#icon-chongwu",
  },
  {
    id: "tx-pet-2",
    book: "宠物专项",
    date: "2026-11-19",
    category: "医疗健康",
    subCategory: "体内外驱虫",
    tags: ["日常必需"],
    name: "月度驱虫与体检",
    remark: "中信银行 · 宠物医院",
    account: "中信银行",
    amount: 280,
    type: 0,
    icon: "#icon-duizhangdan",
  },
  {
    id: "tx-pet-3",
    book: "宠物专项",
    date: "2026-11-05",
    category: "专项补贴",
    subCategory: "预算拨入",
    name: "11 月养宠专项资金",
    remark: "微信钱包",
    account: "微信钱包",
    amount: 1200,
    type: 1,
    icon: "#icon-chongqianbao",
  },
  // 2026 全年历史月度示例流水（用于年视图与跨月对比）
  { id: "tx-h-10a", book: "默认账本", date: "2026-10-10", category: "工资", subCategory: "基本薪资", name: "10 月薪资入账", remark: "招商银行", account: "招商银行", amount: 12500, type: 1, icon: "#icon-chongqianbao" },
  { id: "tx-h-10b", book: "默认账本", date: "2026-10-25", category: "住房", subCategory: "房租月供", name: "10 月房租物业", remark: "招商银行", account: "招商银行", amount: 3200, type: 0, icon: "#icon-chuang" },
  { id: "tx-h-10c", book: "默认账本", date: "2026-10-18", category: "餐饮", subCategory: "正餐聚会", name: "秋日火锅聚餐", remark: "微信钱包", account: "微信钱包", amount: 860, type: 0, icon: "#icon-canyin" },
  { id: "tx-h-10d", book: "旅行基金", date: "2026-10-03", category: "游玩", subCategory: "景点门票", name: "国庆古镇门票与交通", remark: "中信银行", account: "中信银行", amount: 1480, type: 0, icon: "#icon-youxi" },
  { id: "tx-h-09a", book: "默认账本", date: "2026-09-10", category: "工资", subCategory: "基本薪资", name: "9 月薪资与奖金", remark: "招商银行", account: "招商银行", amount: 14200, type: 1, icon: "#icon-chongqianbao" },
  { id: "tx-h-09b", book: "默认账本", date: "2026-09-25", category: "住房", subCategory: "房租月供", name: "9 月房租物业", remark: "招商银行", account: "招商银行", amount: 3200, type: 0, icon: "#icon-chuang" },
  { id: "tx-h-09c", book: "默认账本", date: "2026-09-14", category: "日用品", subCategory: "数码百货", name: "换季衣物与数码配件", remark: "微信钱包", account: "微信钱包", amount: 1580, type: 0, icon: "#icon-xiyuyongpin" },
  { id: "tx-h-09d", book: "宠物专项", date: "2026-09-20", category: "主粮零食", subCategory: "罐头冻干", name: "猫咪主粮冻干补货", remark: "微信钱包", account: "微信钱包", amount: 520, type: 0, icon: "#icon-chongwu" },
  { id: "tx-h-08a", book: "默认账本", date: "2026-08-10", category: "工资", subCategory: "基本薪资", name: "8 月薪资入账", remark: "招商银行", account: "招商银行", amount: 12500, type: 1, icon: "#icon-chongqianbao" },
  { id: "tx-h-08b", book: "默认账本", date: "2026-08-25", category: "住房", subCategory: "房租月供", name: "8 月房租与水电", remark: "招商银行", account: "招商银行", amount: 3420, type: 0, icon: "#icon-chuang" },
  { id: "tx-h-08c", book: "旅行基金", date: "2026-08-16", category: "住宿", subCategory: "酒店民宿", name: "海滨度假民宿预订", remark: "招商银行", account: "招商银行", amount: 2650, type: 0, icon: "#icon-chuang" },
  { id: "tx-h-07a", book: "默认账本", date: "2026-07-10", category: "工资", subCategory: "基本薪资", name: "7 月薪资入账", remark: "招商银行", account: "招商银行", amount: 12500, type: 1, icon: "#icon-chongqianbao" },
  { id: "tx-h-07b", book: "默认账本", date: "2026-07-25", category: "住房", subCategory: "房租月供", name: "7 月房租物业", remark: "招商银行", account: "招商银行", amount: 3200, type: 0, icon: "#icon-chuang" },
  { id: "tx-h-07c", book: "默认账本", date: "2026-07-19", category: "餐饮", subCategory: "咖啡茶饮", name: "夏季冰饮与餐饮", remark: "微信钱包", account: "微信钱包", amount: 940, type: 0, icon: "#icon-xiawucha" },
  { id: "tx-h-06a", book: "默认账本", date: "2026-06-10", category: "工资", subCategory: "绩效奖金", name: "6 月薪资与年中绩效", remark: "招商银行", account: "招商银行", amount: 16800, type: 1, icon: "#icon-chongqianbao" },
  { id: "tx-h-06b", book: "默认账本", date: "2026-06-18", category: "日用品", subCategory: "数码百货", name: "618 居家电器换新", remark: "招商银行", account: "招商银行", amount: 2890, type: 0, icon: "#icon-xiyuyongpin" },
  { id: "tx-h-06c", book: "默认账本", date: "2026-06-25", category: "住房", subCategory: "房租月供", name: "6 月房租物业", remark: "招商银行", account: "招商银行", amount: 3200, type: 0, icon: "#icon-chuang" },
  { id: "tx-h-05a", book: "默认账本", date: "2026-05-10", category: "工资", subCategory: "基本薪资", name: "5 月薪资入账", remark: "招商银行", account: "招商银行", amount: 12500, type: 1, icon: "#icon-chongqianbao" },
  { id: "tx-h-05b", book: "旅行基金", date: "2026-05-02", category: "餐饮", subCategory: "特色正餐", name: "五一川渝美食之旅", remark: "微信钱包", account: "微信钱包", amount: 1920, type: 0, icon: "#icon-canyin" },
  { id: "tx-h-05c", book: "默认账本", date: "2026-05-25", category: "住房", subCategory: "房租月供", name: "5 月房租物业", remark: "招商银行", account: "招商银行", amount: 3200, type: 0, icon: "#icon-chuang" },
  { id: "tx-h-04a", book: "默认账本", date: "2026-04-10", category: "工资", subCategory: "基本薪资", name: "4 月薪资入账", remark: "招商银行", account: "招商银行", amount: 12500, type: 1, icon: "#icon-chongqianbao" },
  { id: "tx-h-04b", book: "默认账本", date: "2026-04-25", category: "住房", subCategory: "房租月供", name: "4 月房租物业", remark: "招商银行", account: "招商银行", amount: 3200, type: 0, icon: "#icon-chuang" },
  { id: "tx-h-04c", book: "宠物专项", date: "2026-04-12", category: "医疗健康", subCategory: "年度疫苗", name: "春季年度疫苗加强针", remark: "中信银行", account: "中信银行", amount: 460, type: 0, icon: "#icon-duizhangdan" },
  { id: "tx-h-03a", book: "默认账本", date: "2026-03-10", category: "工资", subCategory: "基本薪资", name: "3 月薪资入账", remark: "招商银行", account: "招商银行", amount: 12500, type: 1, icon: "#icon-chongqianbao" },
  { id: "tx-h-03b", book: "默认账本", date: "2026-03-25", category: "住房", subCategory: "房租月供", name: "3 月房租物业", remark: "招商银行", account: "招商银行", amount: 3200, type: 0, icon: "#icon-chuang" },
  { id: "tx-h-03c", book: "默认账本", date: "2026-03-17", category: "交通", subCategory: "机场高铁", name: "春游高铁往返", remark: "中信银行", account: "中信银行", amount: 680, type: 0, icon: "#icon-chuzuche" },
  { id: "tx-h-02a", book: "默认账本", date: "2026-02-10", category: "工资", subCategory: "基本薪资", name: "2 月薪资入账", remark: "招商银行", account: "招商银行", amount: 12500, type: 1, icon: "#icon-chongqianbao" },
  { id: "tx-h-02b", book: "默认账本", date: "2026-02-04", category: "餐饮", subCategory: "正餐聚会", name: "春节团圆家宴年货", remark: "微信钱包", account: "微信钱包", amount: 2150, type: 0, icon: "#icon-canyin" },
  { id: "tx-h-02c", book: "默认账本", date: "2026-02-25", category: "住房", subCategory: "房租月供", name: "2 月房租物业", remark: "招商银行", account: "招商银行", amount: 3200, type: 0, icon: "#icon-chuang" },
  { id: "tx-h-01a", book: "默认账本", date: "2026-01-10", category: "工资", subCategory: "基本薪资", name: "1 月薪资与年终奖", remark: "招商银行", account: "招商银行", amount: 22500, type: 1, icon: "#icon-chongqianbao" },
  { id: "tx-h-01b", book: "默认账本", date: "2026-01-25", category: "住房", subCategory: "房租月供", name: "1 月房租物业", remark: "招商银行", account: "招商银行", amount: 3200, type: 0, icon: "#icon-chuang" },
  { id: "tx-h-01c", book: "旅行基金", date: "2026-01-20", category: "经费", subCategory: "预算拨入", name: "年度旅行基金启动金", remark: "招商银行", account: "招商银行", amount: 5000, type: 1, icon: "#icon-chongqianbao" },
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
    subCategory: "咖啡茶饮",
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
    subCategory: "日常简餐",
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
    subCategory: "打车出行",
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
    subCategory: "游戏充值",
    name: "小月卡续费",
    amount: 30,
    account: "微信钱包",
    type: 0,
    icon: "#icon-youxi",
  },
];

export type CurrencyCode = string;

export interface BookMeta {
  id: string;
  name: string;
  description: string;
  currency: CurrencyCode;
}

export interface ExchangeRateItem {
  code: CurrencyCode;
  name: string;
  symbol: string;
  /** 1 单位该货币折合人民币（CNY）金额 */
  rateToCny: number;
  updatedAt: string;
  source: "基准货币" | "示例汇率" | "Frankfurter" | "手动校准";
}

export interface SubCategoryMeta {
  name: string;
  icon: string;
}

export interface CategoryMeta {
  name: string;
  icon: string;
  type: RecordType;
  subCategories: SubCategoryMeta[];
}

export const categoryIconPresets = allCategoryIconPresets;

export const categoryMetaList: CategoryMeta[] = [
  {
    name: "餐饮",
    icon: "#icon-canyin",
    type: 0,
    subCategories: [
      { name: "日常简餐", icon: "#icon-zaocan" },
      { name: "正餐聚会", icon: "#icon-canyin" },
      { name: "咖啡茶饮", icon: "#icon-xiawucha" },
      { name: "水果零食", icon: "#cat-fruit" },
      { name: "外卖夜宵", icon: "#cat-noodle" },
    ],
  },
  {
    name: "住房",
    icon: "#icon-chuang",
    type: 0,
    subCategories: [
      { name: "房租月供", icon: "#icon-chuang" },
      { name: "物业水电", icon: "#cat-bolt" },
      { name: "家居维修", icon: "#cat-tools" },
    ],
  },
  {
    name: "交通",
    icon: "#icon-chuzuche",
    type: 0,
    subCategories: [
      { name: "打车出行", icon: "#icon-chuzuche" },
      { name: "地铁公交", icon: "#cat-subway" },
      { name: "机场高铁", icon: "#cat-plane" },
      { name: "加油停车", icon: "#cat-fuel" },
    ],
  },
  {
    name: "娱乐",
    icon: "#icon-youxi",
    type: 0,
    subCategories: [
      { name: "游戏充值", icon: "#icon-youxi" },
      { name: "影音会员", icon: "#cat-film" },
      { name: "线下演出", icon: "#cat-music" },
      { name: "运动健身", icon: "#cat-sport" },
    ],
  },
  {
    name: "宠物",
    icon: "#icon-chongwu",
    type: 0,
    subCategories: [
      { name: "主粮零食", icon: "#icon-chongwu" },
      { name: "猫砂用品", icon: "#cat-clean" },
      { name: "洗护医疗", icon: "#cat-med" },
    ],
  },
  {
    name: "日用品",
    icon: "#icon-xiyuyongpin",
    type: 0,
    subCategories: [
      { name: "洗护清洁", icon: "#icon-xiyuyongpin" },
      { name: "数码百货", icon: "#cat-bag" },
      { name: "服饰美妆", icon: "#cat-clothes" },
    ],
  },
  {
    name: "通信",
    icon: "#icon-WiFi",
    type: 0,
    subCategories: [
      { name: "手机话费", icon: "#cat-phone" },
      { name: "家庭宽带", icon: "#icon-WiFi" },
      { name: "云盘订阅", icon: "#cat-film" },
    ],
  },
  {
    name: "工资",
    icon: "#icon-chongqianbao",
    type: 1,
    subCategories: [
      { name: "基本薪资", icon: "#icon-chongqianbao" },
      { name: "绩效奖金", icon: "#cat-award" },
      { name: "补贴报销", icon: "#icon-duizhangdan" },
    ],
  },
  {
    name: "兼职",
    icon: "#cat-briefcase",
    type: 1,
    subCategories: [
      { name: "设计咨询", icon: "#cat-briefcase" },
      { name: "技术外包", icon: "#cat-phone" },
      { name: "稿费收益", icon: "#cat-book" },
    ],
  },
  {
    name: "理财",
    icon: "#cat-trend",
    type: 1,
    subCategories: [
      { name: "货币基金", icon: "#cat-trend" },
      { name: "分红利息", icon: "#cat-award" },
      { name: "闲置转卖", icon: "#cat-gift" },
    ],
  },
  {
    name: "转账",
    icon: "#icon-zhuanzhang",
    type: 2,
    subCategories: [{ name: "账户互转", icon: "#icon-zhuanzhang" }],
  },
  {
    name: "还款",
    icon: "#icon-duizhangdan",
    type: 3,
    subCategories: [{ name: "信用卡还款", icon: "#icon-duizhangdan" }],
  },
];

const travelCategories: CategoryMeta[] = [
  {
    name: "交通",
    icon: "#cat-plane",
    type: 0,
    subCategories: [
      { name: "机票高铁", icon: "#cat-plane" },
      { name: "当地打车", icon: "#icon-chuzuche" },
      { name: "交通卡券", icon: "#cat-subway" },
      { name: "租车加油", icon: "#cat-fuel" },
    ],
  },
  {
    name: "住宿",
    icon: "#icon-chuang",
    type: 0,
    subCategories: [
      { name: "酒店民宿", icon: "#icon-chuang" },
      { name: "温泉旅馆", icon: "#cat-home" },
      { name: "青旅营地", icon: "#cat-compass" },
    ],
  },
  {
    name: "餐饮",
    icon: "#icon-canyin",
    type: 0,
    subCategories: [
      { name: "特色正餐", icon: "#icon-canyin" },
      { name: "街头小吃", icon: "#cat-noodle" },
      { name: "甜品咖啡", icon: "#cat-cake" },
    ],
  },
  {
    name: "游玩",
    icon: "#cat-compass",
    type: 0,
    subCategories: [
      { name: "景点门票", icon: "#cat-compass" },
      { name: "展览演出", icon: "#cat-camera" },
      { name: "城市漫步", icon: "#cat-sport" },
    ],
  },
  {
    name: "购物",
    icon: "#icon-hanglijicun",
    type: 0,
    subCategories: [
      { name: "伴手礼", icon: "#cat-gift" },
      { name: "免税百货", icon: "#cat-bag" },
      { name: "药妆服饰", icon: "#cat-clothes" },
    ],
  },
  {
    name: "经费",
    icon: "#icon-chongqianbao",
    type: 1,
    subCategories: [
      { name: "预算拨入", icon: "#icon-chongqianbao" },
      { name: "旅伴 AA", icon: "#cat-gift" },
      { name: "退税返现", icon: "#icon-duizhangdan" },
    ],
  },
  {
    name: "转账",
    icon: "#icon-zhuanzhang",
    type: 2,
    subCategories: [{ name: "账户互转", icon: "#icon-zhuanzhang" }],
  },
  {
    name: "还款",
    icon: "#icon-duizhangdan",
    type: 3,
    subCategories: [{ name: "信用卡还款", icon: "#icon-duizhangdan" }],
  },
];

const petCategories: CategoryMeta[] = [
  {
    name: "主粮零食",
    icon: "#icon-chongwu",
    type: 0,
    subCategories: [
      { name: "进口猫粮", icon: "#icon-chongwu" },
      { name: "罐头冻干", icon: "#cat-fruit" },
      { name: "营养补剂", icon: "#cat-med" },
      { name: "零食肉条", icon: "#cat-cake" },
    ],
  },
  {
    name: "日用耗材",
    icon: "#icon-xiyuyongpin",
    type: 0,
    subCategories: [
      { name: "猫砂除臭", icon: "#cat-clean" },
      { name: "玩具抓板", icon: "#icon-youxi" },
      { name: "窝垫食盆", icon: "#cat-home" },
    ],
  },
  {
    name: "医疗健康",
    icon: "#cat-med",
    type: 0,
    subCategories: [
      { name: "年度疫苗", icon: "#cat-med" },
      { name: "体内外驱虫", icon: "#cat-clean" },
      { name: "体检化验", icon: "#icon-duizhangdan" },
    ],
  },
  {
    name: "洗护寄养",
    icon: "#cat-home",
    type: 0,
    subCategories: [
      { name: "美容洗澡", icon: "#icon-xiyuyongpin" },
      { name: "假期寄养", icon: "#cat-home" },
    ],
  },
  {
    name: "专项补贴",
    icon: "#icon-chongqianbao",
    type: 1,
    subCategories: [
      { name: "预算拨入", icon: "#icon-chongqianbao" },
      { name: "闲置转卖", icon: "#cat-gift" },
      { name: "好友投喂", icon: "#cat-award" },
    ],
  },
  {
    name: "转账",
    icon: "#icon-zhuanzhang",
    type: 2,
    subCategories: [{ name: "账户互转", icon: "#icon-zhuanzhang" }],
  },
  {
    name: "还款",
    icon: "#icon-duizhangdan",
    type: 3,
    subCategories: [{ name: "信用卡还款", icon: "#icon-duizhangdan" }],
  },
];

function cloneCategoryList(list: CategoryMeta[]): CategoryMeta[] {
  return list.map((item) => ({
    ...item,
    subCategories: item.subCategories.map((sub) => ({ ...sub })),
  }));
}

const initialExchangeRates: ExchangeRateItem[] = [
  { code: "CNY", name: "人民币", symbol: "¥", rateToCny: 1, updatedAt: "2026-11-29 09:00", source: "示例汇率" },
  { code: "USD", name: "美元", symbol: "$", rateToCny: 7.245, updatedAt: "2026-11-29 09:00", source: "示例汇率" },
  { code: "HKD", name: "港元", symbol: "HK$", rateToCny: 0.931, updatedAt: "2026-11-29 09:00", source: "示例汇率" },
  { code: "JPY", name: "日元", symbol: "¥", rateToCny: 0.0482, updatedAt: "2026-11-29 09:00", source: "示例汇率" },
  { code: "EUR", name: "欧元", symbol: "€", rateToCny: 7.652, updatedAt: "2026-11-29 09:00", source: "示例汇率" },
  { code: "GBP", name: "英镑", symbol: "£", rateToCny: 9.184, updatedAt: "2026-11-29 09:00", source: "示例汇率" },
];

const anchorRate: ExchangeRateItem = {
  code: "CNY", name: "人民币", symbol: "¥", rateToCny: 1, updatedAt: "", source: "基准货币",
};

interface MarketRates {
  source: "Frankfurter";
  syncedAt: string | null;
  rates: Array<{ code: CurrencyCode; rateToCny: number; quotedOn: string }>;
}

function currencyMeta(code: CurrencyCode) {
  const name = new Intl.DisplayNames(["zh-CN"], { type: "currency" }).of(code) || code;
  const symbol = new Intl.NumberFormat("zh-CN", { style: "currency", currency: code })
    .formatToParts(0).find((part) => part.type === "currency")?.value || code;
  return { code, name, symbol };
}

function errorMessage(error: unknown, fallback: string) {
  return (error as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback;
}

export const tagColorPresets: { color: string; label: string }[] = [
  { color: MONEY_COLORS.expense, label: "珊瑚红" },
  { color: MONEY_COLORS.accent, label: "胡桃朱" },
  { color: MONEY_COLORS.income, label: "薄荷青" },
  { color: MONEY_COLORS.repay, label: "晴空蓝" },
  { color: MONEY_COLORS.transfer, label: "紫罗兰" },
  { color: MONEY_COLORS.amber, label: "琥珀金" },
  { color: "#64748B", label: "玄石灰" },
];

const initialTags: LedgerTag[] = [
  { id: "tag-1", name: "日常必需", color: MONEY_COLORS.repay, description: "刚需生活、通勤与房租支出" },
  { id: "tag-2", name: "聚会请客", color: MONEY_COLORS.expense, description: "亲友聚餐与人情往来" },
  { id: "tag-3", name: "可报销", color: MONEY_COLORS.income, description: "差旅、办公或代垫可报销项目" },
  { id: "tag-4", name: "冲动消费", color: MONEY_COLORS.amber, description: "非计划购物或娱乐氪金" },
  { id: "tag-5", name: "自动续费", color: MONEY_COLORS.transfer, description: "会员订阅与周期扣款项" },
  { id: "tag-6", name: "胡桃相关", color: MONEY_COLORS.accent, description: "往生堂主题周边与特别活动" },
];

export const accountIconPresets = allAccountIconPresets;

export const useLedgerStore = defineStore("ledger", () => {
  const { assetsData } = assetsList();
  const baseCurrency = ref<CurrencyCode>("CNY");
  const weekStart = ref<"周一" | "周日">("周一");
  const billReminder = ref(true);
  const budgetReminder = ref(true);
  const desktopReminders = ref(false);
  const marketRates = ref<MarketRates>({ source: "Frankfurter", syncedAt: null, rates: [] });
  const rateOverrides = ref<Record<string, { rateToCny: number; updatedAt: string }>>({});
  const ratesLoading = ref(false);
  const exchangeRates = computed<ExchangeRateItem[]>(() => {
    const defaults = isMockMode ? initialExchangeRates : [anchorRate];
    const rates = new Map(defaults.map((item) => [item.code, item]));
    for (const item of marketRates.value.rates) {
      rates.set(item.code, { ...currencyMeta(item.code), rateToCny: item.rateToCny,
        updatedAt: item.quotedOn, source: marketRates.value.source });
    }
    for (const [code, item] of Object.entries(rateOverrides.value)) {
      rates.set(code, { ...currencyMeta(code), ...item, source: "手动校准" });
    }
    return [...rates.values()];
  });

  function getRateToCny(code: CurrencyCode) {
    return exchangeRates.value.find((r) => r.code === code)?.rateToCny ?? NaN;
  }

  function convertAmount(amount: number, from: CurrencyCode, to: CurrencyCode) {
    if (!Number.isFinite(amount)) return 0;
    if (from === to) return amount;
    const fromRate = getRateToCny(from);
    const toRate = getRateToCny(to);
    if (!Number.isFinite(fromRate) || !Number.isFinite(toRate) || toRate <= 0) return NaN;
    return (amount * fromRate) / toRate;
  }

  function formatCurrency(amount: number, code: CurrencyCode = baseCurrency.value) {
    if (!Number.isFinite(amount)) return "—";
    const options: Intl.NumberFormatOptions = { style: "currency", currency: code };
    // Older records may have fractional balances in currencies normally displayed as whole units.
    if (toAccountCents(amount) % currencyUnitCents(code)) options.maximumFractionDigits = 2;
    return new Intl.NumberFormat("zh-CN", options).format(amount);
  }

  const accounts = ref<AssetAccount[]>([
    ...assetsData.map((item, idx) => ({
      id: `acc-${idx + 1}`,
      ...item,
      category: "资金账户" as const,
      currency: "CNY" as CurrencyCode,
    })),
    {
      id: "acc-topup-1",
      name: "盒马储值卡",
      remark: "商超生鲜储值余额",
      path: "#icon-canyin",
      type: "充值账户",
      category: "充值账户",
      balance: 680,
      currency: "CNY",
    },
    {
      id: "acc-topup-2",
      name: "城市交通卡",
      remark: "地铁公交 NFC 钱包",
      path: "#icon-chuzuche",
      type: "充值账户",
      category: "充值账户",
      balance: 215,
      currency: "CNY",
    },
    {
      id: "acc-invest-1",
      name: "招商朝朝宝",
      remark: "活期稳健现金理财",
      path: "#icon-chongqianbao",
      type: "理财账户",
      category: "理财账户",
      balance: 38500,
      currency: "CNY",
    },
    {
      id: "acc-invest-2",
      name: "货币基金账户",
      remark: "低波动定期申赎理财",
      path: "#icon-duizhangdan",
      type: "理财账户",
      category: "理财账户",
      balance: 15200,
      currency: "CNY",
    },
  ]);
  const debtAccounts = ref<DebtAccount[]>([
    {
      id: "debt-1",
      name: "招商银行信用卡",
      remark: "信用卡 6803",
      path: "#icon-zhaoshangyinhang",
      category: "信用账户",
      balance: 2480,
      currency: "CNY",
    },
    {
      id: "debt-2",
      name: "中信银行信用卡",
      remark: "信用卡 8819",
      path: "#icon-zhongxinyinhang",
      category: "信用账户",
      balance: 0,
      currency: "CNY",
    },
    {
      id: "debt-3",
      name: "工商银行房贷专户",
      remark: "按揭专户",
      path: "#icon-gongshangyinhang",
      category: "信用账户",
      balance: 0,
      currency: "CNY",
    },
  ]);
  const creditDebt = computed(() => Number(debtAccounts.value
    .filter(item => item.balance > 0)
    .reduce((sum, item) => sum + convertAmount(item.balance, item.currency, baseCurrency.value), 0)
    .toFixed(2)));
  const creditOverpayment = computed(() => debtAccounts.value
    .filter(item => item.balance < 0)
    .reduce((sum, item) => sum + convertAmount(-item.balance, item.currency, baseCurrency.value), 0));
  const monthlyBudget = ref(8000);
  const bookList = ref<BookMeta[]>([
    { id: "book-1", name: "默认账本", description: "个人日常收支与全资产主力账本", currency: "CNY" },
    { id: "book-2", name: "旅行基金", description: "交通住宿、门票餐饮与汇率换算专项", currency: "JPY" },
    { id: "book-3", name: "宠物专项", description: "主粮零食、猫砂用品与医疗护理记录", currency: "CNY" },
  ]);
  const currentBook = ref("默认账本");
  const today = ref(walletToday());
  const currentMonth = computed(() => today.value.slice(0, 7));
  const books = computed(() => bookList.value.map((b) => b.name));
  const currentBookMeta = computed(
    () => bookList.value.find((b) => b.name === currentBook.value) || bookList.value[0]
  );

  const categoryByBook = ref<Record<string, CategoryMeta[]>>(Object.assign(Object.create(null), {
    默认账本: cloneCategoryList(categoryMetaList),
    旅行基金: cloneCategoryList(travelCategories),
    宠物专项: cloneCategoryList(petCategories),
  }));

  function getCategoriesForBook(bookName: string): CategoryMeta[] {
    if (!Object.prototype.hasOwnProperty.call(categoryByBook.value, bookName)) {
      categoryByBook.value[bookName] = cloneCategoryList(categoryMetaList);
    }
    return categoryByBook.value[bookName];
  }

  const currentCategories = computed(() => getCategoriesForBook(currentBook.value));

  const searchQuery = ref("");
  const selectedDate = ref<string | null>(null);
  const calendarMode = ref<"month" | "year">("month");
  const [todayYear, todayMonth] = walletToday().split("-").map(Number);
  const calendarYear = ref(todayYear);
  const calendarMonth = ref(todayMonth);
  const selectedYearMonth = ref<string | null>(null);
  const recordModalOpen = ref(false);
  const recordPreset = ref<(Partial<LedgerTransaction> & { requirePresetAccount?: boolean; editId?: string }) | null>(null);
  const sidebarCollapsed = ref(false);

  const transactions = ref<LedgerTransaction[]>([...initialTransactions]);
  const reportTransactions = computed(() => transactions.value.filter(tx => tx.balanceAdjustment !== "balance-only"));
  const currentBookTransactions = computed(() => reportTransactions.value.filter(
    (tx) => (tx.book || "默认账本") === currentBook.value
  ));

  function reportAmount(tx: LedgerTransaction) {
    return tx.currency === baseCurrency.value
      ? tx.amount
      : convertAmount(tx.amount, tx.currency || "CNY", baseCurrency.value);
  }

  function transferReceivedAmount(tx: LedgerTransaction) {
    return tx.transferExchange ? transferCreditCents(tx.amount, tx.transferExchange) / 100 : undefined;
  }
  const reminders = ref<LedgerReminder[]>([...initialReminders]);
  const tags = ref<LedgerTag[]>(initialTags.map((t) => ({ ...t })));
  const categoryLimits = ref<Record<string, number>>(Object.assign(Object.create(null), {
    住房: 3500, 餐饮: 1800, 娱乐: 600, 宠物: 500, 日用品: 800, 交通: 500, 通信: 300,
  }));
  const ruleIcons: Record<string, string> = {
    住房: "#icon-chuang", 通信: "#icon-WiFi", 工资: "#icon-chongqianbao", 娱乐: "#icon-youxi", 运动: "#cat-sport",
  };
  const periodicRules = ref<PeriodicRule[]>(billingRules.map(({ icon, ...rule }, idx) => ({
    ...rule, id: `rule-${idx + 1}`, iconSvg: ruleIcons[rule.category] || "#icon-duizhangdan",
  })));
  const dismissedReminders = ref<string[]>([]);
  const skippedOccurrences = ref<string[]>([]);
  const bookedOccurrences = computed(() => new Set(transactions.value.flatMap(tx => tx.occurrence ? [tx.occurrence] : [])));
  const currentReminders = computed<LedgerReminder[]>(() => {
    if (!billReminder.value) return [];
    const month = currentMonth.value;
    const rows: Array<LedgerReminder & { due: string }> = [];
    function append(id: string, name: string, icon: string, due: string, amount: number, currency: string,
      label: string, action: Pick<LedgerReminder, "creditAccount" | "ruleId" | "occurrenceMonth">) {
      const days = daysUntil(today.value, due);
      const paid = dismissedReminders.value.includes(id);
      rows.push({
        id, bank: name, icon, due, dueLabel: due, statementLabel: label, amount, currency, ...action,
        urgent: days <= 0,
        urgencyText: days < 0 ? `逾期 ${-days} 天` : days === 0 ? "今日到期" : "明日到期",
        paid,
      });
      return !paid;
    }
    function upcomingDates(day: number, since?: string) {
      const dates = [];
      for (let period = since?.slice(0, 7) ?? month; period <= shiftMonth(month, 1); period = shiftMonth(period, 1)) {
        const due = monthlyDueDate(period, day);
        if ((!since || due >= since) && daysUntil(today.value, due) <= 1) dates.push({ period, due });
      }
      return dates;
    }
    for (const account of debtAccounts.value) {
      const statement = account.billing?.statements.filter(item => item.closedOn <= today.value)
        .reduce<CreditStatement | undefined>(
          (latest, item) => !latest || item.closedOn > latest.closedOn ? item : latest, undefined);
      const statementRemaining = statement ? statementProgress(statement, account, transactions.value, today.value).remaining : 0;
      if (statement && statementRemaining && daysUntil(today.value, statement.dueOn) <= 1) {
        append(`credit/${account.id}/statement/${statement.closedOn}`, account.name, account.path,
          statement.dueOn, statementRemaining / 100, account.currency, "信用卡账单", { creditAccount: account.name });
      }
      if (!account.repayDay || account.balance <= 0) continue;
      const coveredThrough = statement ? nextMonthlyDate(statement.closedOn, account.repayDay).slice(0, 7) : "";
      const newCharges = transactions.value.flatMap(tx => {
        const cents = tx.balanceEffects?.find(effect => effect.accountId === account.id)?.cents;
        return cents && cents > 0 ? [{ date: tx.date, cents }] : [];
      });
      for (const { period, due } of upcomingDates(account.repayDay, account.repayTrackedOn)) {
        if (period <= coveredThrough) continue;
        const laterCharges = newCharges.reduce((sum, charge) => charge.date > due ? sum + charge.cents : sum, 0);
        const amount = (Math.round(account.balance * 100) - laterCharges - statementRemaining) / 100;
        if (amount <= 0) continue;
        if (append(`credit/${account.id}/${period}`, account.name, account.path, due, amount, account.currency,
          "信用账户还款", { creditAccount: account.name })) break;
      }
    }
    for (const rule of periodicRules.value) {
      if (!rule.active || rule.kind !== "支出") continue;
      const account = [...accounts.value, ...debtAccounts.value].find(item => item.name === rule.account);
      if (!account) continue;
      for (const { period, due } of upcomingDates(rule.day, rule.startsOn)) {
        const occurrence = `${rule.id}/${period}`;
        if (bookedOccurrences.value.has(occurrence) || (rule.processedThrough && period <= rule.processedThrough) ||
          skippedOccurrences.value.includes(occurrence)) continue;
        if (append(`period/${occurrence}`, rule.name, rule.iconSvg, due, rule.amount, account.currency,
          "周期账单", { ruleId: rule.id, occurrenceMonth: period })) break;
      }
    }
    return [...rows.sort((a, b) => Number(a.paid) - Number(b.paid) || a.due.localeCompare(b.due)), ...reminders.value];
  });

  function refreshWalletDay() {
    today.value = walletToday();
    if (!isMockMode) return;
    const allAccounts = [...accounts.value, ...debtAccounts.value];
    const result = runPeriodicRules(periodicRules.value, transactions.value, allAccounts, currentBook.value, today.value, skippedOccurrences.value);
    if (result.changed) {
      periodicRules.value = result.rules;
      const balanceById = new Map(result.accounts.map(account => [account.id, account.balance]));
      for (const account of allAccounts) account.balance = balanceById.get(account.id)!;
      transactions.value = [...result.posted, ...transactions.value].sort((a, b) => b.date.localeCompare(a.date));
    }
  }
  const demoCleared = ref(false);
  const showDemoTrends = computed(() => isMockMode && !demoCleared.value);

  function walletResources() {
    return {
      books: bookList.value,
      categories: categoryByBook.value,
      tags: tags.value,
      records: transactions.value,
      accounts: { assets: accounts.value, debts: debtAccounts.value },
      reminders: reminders.value,
      "periodic-rules": periodicRules.value,
      budgets: { monthly: monthlyBudget.value, categories: categoryLimits.value },
      settings: {
        currentBook: currentBook.value, baseCurrency: baseCurrency.value,
        weekStart: weekStart.value, billReminder: billReminder.value, budgetReminder: budgetReminder.value,
        dismissedReminders: dismissedReminders.value, skippedOccurrences: skippedOccurrences.value,
        desktopReminders: desktopReminders.value,
      },
      "rate-overrides": rateOverrides.value,
    };
  }

  type Resources = ReturnType<typeof walletResources>;
  type Snapshot = { revision: number; resources: Resources };
  type Backup = { version: 1; exportedAt: string; resources: Resources };
  type ResourceKey = keyof Resources;

  function applyResources(data: Resources) {
    const { settings, budgets } = data;
    const categories: Record<string, CategoryMeta[]> = Object.assign(Object.create(null), data.categories);
    for (const book of data.books) {
      const list = categories[book.name] ? [...categories[book.name]] : [];
      // Upgraded databases may contain only the categories that were previously configured.
      for (const type of [0, 1, 2, 3]) {
        if (!list.some(item => item.type === type)) {
          list.push(...cloneCategoryList(categoryMetaList.filter(item => item.type === type)));
        }
      }
      categories[book.name] = list;
    }
    bookList.value = data.books;
    categoryByBook.value = categories;
    tags.value = data.tags;
    transactions.value = data.records;
    accounts.value = data.accounts.assets;
    debtAccounts.value = data.accounts.debts;
    reminders.value = data.reminders;
    periodicRules.value = data["periodic-rules"];
    monthlyBudget.value = budgets.monthly;
    categoryLimits.value = Object.assign(Object.create(null), budgets.categories);
    currentBook.value = settings.currentBook;
    baseCurrency.value = settings.baseCurrency;
    weekStart.value = settings.weekStart;
    billReminder.value = settings.billReminder;
    budgetReminder.value = settings.budgetReminder;
    desktopReminders.value = settings.desktopReminders ?? false;
    dismissedReminders.value = settings.dismissedReminders ?? [];
    skippedOccurrences.value = settings.skippedOccurrences ?? [];
    rateOverrides.value = data["rate-overrides"];
  }

  const walletReady = ref(isMockMode);
  const loadingWallet = ref(false);
  const savingWallet = ref(false);
  const resettingWallet = ref(false);
  const walletError = ref("");
  const walletConflict = ref(false);
  let revision = 0;
  let saved: Partial<Record<ResourceKey, string>> = {};
  let pendingSave: Promise<boolean> | undefined;

  function captureResources() {
    const state = walletResources();
    return Object.fromEntries(
      Object.entries(state).map(([key, value]) => [key, JSON.stringify(value)])
    ) as Record<ResourceKey, string>;
  }

  function applySnapshot(snapshot: Snapshot) {
    applyResources(snapshot.resources);
    revision = snapshot.revision;
    saved = captureResources();
  }

  async function loadWallet() {
    if (isMockMode || loadingWallet.value || savingWallet.value || resettingWallet.value) return;
    loadingWallet.value = true;
    walletError.value = "";
    try {
      const response = await api.get<Snapshot>("/wallet", { timeout: 8000 });
      applySnapshot(response.data);
      walletReady.value = true;
      walletConflict.value = false;
      void readMarketRates();
    } catch (error) {
      walletError.value = errorMessage(error, "暂时无法读取账本，请重试");
    } finally {
      loadingWallet.value = false;
    }
  }

  async function refreshScheduledWallet() {
    refreshWalletDay();
    if (isMockMode || !walletReady.value || loadingWallet.value || savingWallet.value || resettingWallet.value || walletError.value) return;
    if (Object.entries(captureResources()).some(([key, value]) => saved[key as ResourceKey] !== value)) return;
    const startRevision = revision;
    try {
      const response = await api.get<Snapshot>("/wallet", {
        timeout: 8000,
        headers: { "If-None-Match": `"wallet-${startRevision}"` },
        validateStatus: status => status === 200 || status === 304,
      });
      if (response.status === 304) return;
      const { data } = response;
      if (data.revision > startRevision && revision === startRevision && !savingWallet.value &&
        !resettingWallet.value && !loadingWallet.value && !walletError.value &&
        Object.entries(captureResources()).every(([key, value]) => saved[key as ResourceKey] === value)) {
        applySnapshot(data);
      }
    } catch {
      // Background polling retries at the next interval.
    }
  }

  async function revisionForSync() {
    if (!await saveWallet()) throw new Error("请先解决本地账本保存错误。");
    return revision;
  }

  function createBackup(): Backup {
    const resources = JSON.parse(JSON.stringify(walletResources())) as Resources;
    resources.records = resources.records.map(tx => ({
      ...tx, book: tx.book ?? "默认账本", currency: tx.currency ?? "CNY",
    }));
    return { version: 1, exportedAt: new Date().toISOString(), resources };
  }

  async function verifiedBackup(file: unknown): Promise<Backup> {
    const { validateBackupFile } = await import("@/store/walletBackup");
    if (!validateBackupFile(file)) throw new Error("请使用胡桃钱包导出的有效 JSON 备份。");
    const backup = file as Backup;
    if (!backup.resources.books.some(book => book.name === backup.resources.settings.currentBook)) {
      throw new Error("备份的当前账本不存在。");
    }
    return backup;
  }

  function readBackup(content: string) {
    return verifiedBackup(JSON.parse(content));
  }

  async function restoreBackup(file: Backup) {
    if (loadingWallet.value || savingWallet.value || resettingWallet.value || walletConflict.value) {
      throw new Error("请等当前账本操作完成后再恢复。");
    }
    resettingWallet.value = true;
    try {
      if (isMockMode) {
        const backup = await verifiedBackup(file);
        applyResources(backup.resources);
        demoCleared.value = true;
      } else {
        const { data } = await api.post<Snapshot>("/wallet/restore", {
          revision, version: file.version, resources: file.resources,
        }, { timeout: 30_000 });
        applySnapshot(data);
      }
      selectedDate.value = null;
      selectedYearMonth.value = null;
      searchQuery.value = "";
      walletError.value = "";
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      if (status === 409) {
        walletConflict.value = true;
        walletError.value = "账本已更新，请载入最新数据。";
      }
      throw new Error(errorMessage(error, "恢复失败，请检查备份文件后重试。"));
    } finally {
      resettingWallet.value = false;
    }
  }

  function saveWallet(): Promise<boolean> {
    if (isMockMode) return Promise.resolve(true);
    if (pendingSave) return pendingSave;
    if (!walletReady.value || loadingWallet.value || walletConflict.value) return Promise.resolve(false);
    pendingSave = (async () => {
      savingWallet.value = true;
      walletError.value = "";
      let sent: Record<ResourceKey, string> | undefined;
      try {
        // Changes made during a request are picked up by the next iteration.
        while (!resettingWallet.value) {
          const current = captureResources();
          const keys = (Object.keys(current) as ResourceKey[]).filter((key) => current[key] !== saved[key]);
          if (!keys.length) return true;
          sent = current;
          const changes = Object.fromEntries(
            keys.filter((key) => key !== "records").map((key) => [key, JSON.parse(current[key])])
          );
          const recordChanges = keys.includes("records")
            ? diffRecords<LedgerTransaction>(JSON.parse(saved.records ?? "[]"), JSON.parse(current.records))
            : undefined;
          const { data } = await api.patch<{ revision: number }>(
            "/wallet", { revision, changes, recordChanges }, { timeout: 8000 }
          );
          revision = data.revision;
          saved = current;
        }
        return false;
      } catch (error) {
        const status = (error as { response?: { status?: number } })?.response?.status;
        walletConflict.value = status === 409;
        walletError.value = errorMessage(error, "有修改尚未保存，请重试");
        if ((status === 400 || status === 413 || status === 422) && sent) {
          const current = captureResources();
          const rejected = sent;
          const restored = Object.entries(current).map(([key, value]) => {
            const resource = key as ResourceKey;
            return [key, keepLaterEdits(
              JSON.parse(saved[resource]!), JSON.parse(rejected[resource]), JSON.parse(value)
            )];
          });
          applyResources(Object.fromEntries(restored) as Resources);
        }
        return false;
      } finally {
        savingWallet.value = false;
      }
    })().finally(() => { pendingSave = undefined; });
    return pendingSave;
  }

  if (!isMockMode) {
    watch(walletResources, () => {
      if (!resettingWallet.value && !walletError.value) void saveWallet();
    }, { deep: true });
  }

  async function readMarketRates() {
    if (isMockMode || ratesLoading.value || resettingWallet.value) return;
    const resetSequence = rateResetSequence;
    try {
      const { data } = await api.get<MarketRates>("/exchange-rates", { timeout: 8000 });
      if (resetSequence === rateResetSequence && !ratesLoading.value &&
        (data.syncedAt || "") >= (marketRates.value.syncedAt || "")) {
        marketRates.value = data;
      }
    } catch {
      // Keep displaying the last successful response until the next refresh.
    }
  }

  let rateResetSequence = 0;
  async function syncMarketRates() {
    if (isMockMode || ratesLoading.value || resettingWallet.value) return false;
    const resetSequence = rateResetSequence;
    ratesLoading.value = true;
    try {
      const { data } = await api.post<MarketRates>("/exchange-rates/sync", {}, { timeout: 15000 });
      if (resetSequence !== rateResetSequence) return false;
      marketRates.value = data;
      return Boolean(data.syncedAt);
    } finally {
      ratesLoading.value = false;
    }
  }

  async function resetWallet(clearLocalBackups = false) {
    if (resettingWallet.value || walletConflict.value) return false;
    resettingWallet.value = true;
    rateResetSequence++;
    try {
      if (isMockMode) {
        applyResources({
          books: [{ id: "book-default", name: "默认账本", description: "", currency: "CNY" }],
          categories: {}, tags: [], accounts: { assets: [], debts: [] }, records: [],
          reminders: [], "periodic-rules": [], budgets: { monthly: 0, categories: {} },
          settings: { currentBook: "默认账本", baseCurrency: "CNY", weekStart: "周一", billReminder: true, budgetReminder: true, dismissedReminders: [], skippedOccurrences: [], desktopReminders: false },
          "rate-overrides": {},
        });
        demoCleared.value = true;
      } else {
        // Discard unsaved edits. Any in-flight write must settle before the reset.
        await pendingSave;
        const { data } = await api.post<Snapshot>("/settings/reset", { revision, confirm: "RESET", clearLocalBackups }, { timeout: 30_000 });
        applySnapshot(data);
      }
      marketRates.value = { source: "Frankfurter", syncedAt: null, rates: [] };
      searchQuery.value = "";
      resetCalendarToToday();
      closeRecordModal();
      walletError.value = "";
      return true;
    } catch (error) {
      walletConflict.value = (error as { response?: { status?: number } })?.response?.status === 409;
      throw new Error(errorMessage(error, "重置可能未完成，请重新载入确认"));
    } finally {
      resettingWallet.value = false;
      void readMarketRates();
    }
  }

  const activeMonthPrefix = computed(
    () => `${calendarYear.value}-${String(calendarMonth.value).padStart(2, "0")}`
  );

  const activePeriodPrefix = computed(() => {
    if (calendarMode.value === "year") {
      return selectedYearMonth.value || String(calendarYear.value);
    }
    return activeMonthPrefix.value;
  });

  const activePeriodLabel = computed(() => {
    if (calendarMode.value === "year") {
      if (selectedYearMonth.value) {
        const [y, m] = selectedYearMonth.value.split("-").map(Number);
        return `${y} 年 ${m} 月`;
      }
      return `${calendarYear.value} 年全年`;
    }
    return `${calendarYear.value} 年 ${calendarMonth.value} 月`;
  });

  const isAnnualOverview = computed(
    () => calendarMode.value === "year" && !selectedYearMonth.value
  );

  const totalAssets = computed(() =>
    Number(
      accounts.value
        .reduce((sum, item) => sum + convertAmount(item.balance, item.currency, baseCurrency.value), creditOverpayment.value)
        .toFixed(2)
    )
  );
  const netWorth = computed(() => Number((totalAssets.value - creditDebt.value).toFixed(2)));

  const monthlyExpense = computed(() =>
    currentBookTransactions.value
      .filter((t) => t.type === 0 && t.date.startsWith(currentMonth.value))
      .reduce((sum, t) => sum + reportAmount(t), 0)
  );

  const monthlyIncome = computed(() =>
    currentBookTransactions.value
      .filter((t) => t.type === 1 && t.date.startsWith(currentMonth.value))
      .reduce((sum, t) => sum + reportAmount(t), 0)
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

  /** 跟随首页收支日历当前激活周期（支持月视图/年视图）动态汇总 */
  const activePeriodExpense = computed(() =>
    Number(
      currentBookTransactions.value
        .filter((t) => t.type === 0 && t.date.startsWith(activePeriodPrefix.value))
        .reduce((sum, t) => sum + reportAmount(t), 0)
        .toFixed(2)
    )
  );

  const activePeriodIncome = computed(() =>
    Number(
      currentBookTransactions.value
        .filter((t) => t.type === 1 && t.date.startsWith(activePeriodPrefix.value))
        .reduce((sum, t) => sum + reportAmount(t), 0)
        .toFixed(2)
    )
  );

  const activePeriodBudget = computed(() =>
    isAnnualOverview.value ? monthlyBudget.value * 12 : monthlyBudget.value
  );

  const activeRemainingBudget = computed(() =>
    Math.max(0, activePeriodBudget.value - activePeriodExpense.value)
  );

  const activeBudgetUsedPercent = computed(() => {
    if (activePeriodBudget.value <= 0) return 0;
    return Math.min(100, Math.round((activePeriodExpense.value / activePeriodBudget.value) * 100));
  });

  const activeSavingsRate = computed(() => {
    if (activePeriodIncome.value <= 0) return 0;
    return Math.max(
      0,
      Math.round(
        ((activePeriodIncome.value - activePeriodExpense.value) / activePeriodIncome.value) * 100
      )
    );
  });

  const categoryBreakdown = computed(() => {
    const map = new Map<string, number>();
    for (const tx of currentBookTransactions.value) {
      if (tx.type !== 0 || !tx.date.startsWith(currentMonth.value)) continue;
      map.set(tx.category, (map.get(tx.category) || 0) + reportAmount(tx));
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
      .sort((a, b) => b.value - a.value);
  });

  const activeCategoryBreakdown = computed(() => {
    const prefix = activePeriodPrefix.value;
    const map = new Map<string, number>();
    for (const tx of currentBookTransactions.value) {
      if (tx.type !== 0 || !tx.date.startsWith(prefix)) continue;
      map.set(tx.category, (map.get(tx.category) || 0) + reportAmount(tx));
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
      .sort((a, b) => b.value - a.value);
  });

  /** 一级分类 + 二级分类明细汇总（支持支出与收入，可选限定账本列表与时间前缀） */
  function getCategoryHierarchy(
    targetType: 0 | 1,
    bookNames?: string[],
    datePrefix = currentMonth.value
  ) {
    const allowedBooks = bookNames ? new Set(bookNames) : null;
    const parentMap = new Map<
      string,
      { name: string; value: number; children: Map<string, number> }
    >();

    for (const tx of reportTransactions.value) {
      if (tx.type !== targetType) continue;
      if (datePrefix && !tx.date.startsWith(datePrefix)) continue;
      if (allowedBooks && !allowedBooks.has(tx.book || "默认账本")) continue;
      let parent = parentMap.get(tx.category);
      if (!parent) {
        parent = { name: tx.category, value: 0, children: new Map() };
        parentMap.set(tx.category, parent);
      }
      parent.value += reportAmount(tx);
      const subName = tx.subCategory || "其他";
      parent.children.set(subName, (parent.children.get(subName) || 0) + reportAmount(tx));
    }

    return Array.from(parentMap.values())
      .map((item) => ({
        name: item.name,
        value: Number(item.value.toFixed(2)),
        subCategories: Array.from(item.children.entries())
          .map(([subName, subVal]) => ({
            name: subName,
            parent: item.name,
            value: Number(subVal.toFixed(2)),
          }))
          .sort((a, b) => b.value - a.value),
      }))
      .sort((a, b) => b.value - a.value);
  }

  function buildDailySeriesForMonth(year: number, month: number) {
    const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;
    const days: { date: string; day: string; expense: number; income: number }[] = [];
    const expenseMap = new Map<string, number>();
    const incomeMap = new Map<string, number>();
    for (const tx of currentBookTransactions.value) {
      if (!tx.date.startsWith(monthPrefix)) continue;
      if (tx.type === 0) {
        expenseMap.set(tx.date, (expenseMap.get(tx.date) || 0) + reportAmount(tx));
      } else if (tx.type === 1) {
        incomeMap.set(tx.date, (incomeMap.get(tx.date) || 0) + reportAmount(tx));
      }
    }
    const isDemoCurrentMonth = showDemoTrends.value && currentBook.value === "默认账本" && year === 2026 && month === 11;
    const expenseBaseline: Record<number, number> = {
      1: 95, 3: 142, 5: 79, 7: 230, 9: 64, 11: 118, 12: 265,
      14: 190, 17: 74, 19: 156,
    };
    const daysInMonth = isDemoCurrentMonth ? 29 : new Date(year, month, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const dd = String(d).padStart(2, "0");
      const dateStr = `${monthPrefix}-${dd}`;
      const actualExpense = expenseMap.get(dateStr) || 0;
      const actualIncome = incomeMap.get(dateStr) || 0;
      days.push({
        date: dateStr,
        day: `${d}日`,
        expense:
          actualExpense > 0
            ? Number(actualExpense.toFixed(2))
            : isDemoCurrentMonth
              ? expenseBaseline[d] || 48
              : 0,
        income: Number(actualIncome.toFixed(2)),
      });
    }
    return days;
  }

  function buildMonthlySeriesForYear(year: number) {
    const yearPrefix = String(year);
    const expenseMap = new Map<string, number>();
    const incomeMap = new Map<string, number>();
    for (const tx of currentBookTransactions.value) {
      if (!tx.date.startsWith(yearPrefix)) continue;
      const ym = tx.date.slice(0, 7);
      if (tx.type === 0) {
        expenseMap.set(ym, (expenseMap.get(ym) || 0) + reportAmount(tx));
      } else if (tx.type === 1) {
        incomeMap.set(ym, (incomeMap.get(ym) || 0) + reportAmount(tx));
      }
    }
    return Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const ym = `${year}-${String(m).padStart(2, "0")}`;
      return {
        date: ym,
        day: `${m}月`,
        expense: Number((expenseMap.get(ym) || 0).toFixed(2)),
        income: Number((incomeMap.get(ym) || 0).toFixed(2)),
      };
    });
  }

  const dailyCashflowSeries = computed(() => buildDailySeriesForMonth(todayYear, todayMonth));

  const activeCashflowSeries = computed(() => {
    if (calendarMode.value === "year") {
      if (selectedYearMonth.value) {
        const [y, m] = selectedYearMonth.value.split("-").map(Number);
        return buildDailySeriesForMonth(y, m);
      }
      return buildMonthlySeriesForYear(calendarYear.value);
    }
    return buildDailySeriesForMonth(calendarYear.value, calendarMonth.value);
  });

  function setCalendarMode(mode: "month" | "year") {
    if (calendarMode.value === mode) return;
    calendarMode.value = mode;
    selectedDate.value = null;
    if (mode === "month" && selectedYearMonth.value) {
      const [y, m] = selectedYearMonth.value.split("-").map(Number);
      calendarYear.value = y;
      calendarMonth.value = m;
    }
    selectedYearMonth.value = null;
  }

  function setCalendarMonth(year: number, month: number) {
    calendarYear.value = year;
    calendarMonth.value = month;
    selectedYearMonth.value = null;
    if (selectedDate.value && !selectedDate.value.startsWith(`${year}-${String(month).padStart(2, "0")}`)) {
      selectedDate.value = null;
    }
  }

  function shiftCalendarPeriod(delta: number) {
    if (calendarMode.value === "year") {
      calendarYear.value += delta;
      selectedYearMonth.value = null;
      selectedDate.value = null;
      return;
    }
    const next = new Date(calendarYear.value, calendarMonth.value - 1 + delta, 1);
    setCalendarMonth(next.getFullYear(), next.getMonth() + 1);
  }

  function toggleSelectedYearMonth(ym: string) {
    selectedDate.value = null;
    selectedYearMonth.value = selectedYearMonth.value === ym ? null : ym;
  }

  function resetCalendarToToday() {
    const [year, month] = walletToday().split("-").map(Number);
    calendarYear.value = year;
    calendarMonth.value = month;
    selectedDate.value = null;
    selectedYearMonth.value = null;
  }

  function openRecordModal(preset?: NonNullable<typeof recordPreset.value>) {
    recordPreset.value = preset || null;
    recordModalOpen.value = true;
  }

  function closeRecordModal() {
    recordModalOpen.value = false;
    recordPreset.value = null;
  }

  function openRuleOccurrence(id: string, month = currentMonth.value, date = today.value) {
    const rule = periodicRules.value.find(item => item.id === id);
    if (!rule) return;
    const occurrence = `${rule.id}/${month}`;
    if (bookedOccurrences.value.has(occurrence)) return;
    openRecordModal({
      type: rule.kind === "收入" ? 1 : 0, book: rule.book ?? currentBook.value, date, occurrence,
      category: rule.category, name: rule.name, amount: rule.amount, currency: getAccountCurrency(rule.account),
      account: rule.account, requirePresetAccount: true, icon: rule.iconSvg, remark: "周期账单手动入账",
    });
  }

  function openTransactionEdit(tx: LedgerTransaction) {
    if (tx.balanceAdjustment === "balance-only") return;
    const originalCurrency = tx.originalCurrency ?? tx.currency ?? "CNY";
    openRecordModal({ ...tx, editId: tx.id, amount: tx.originalAmount ?? tx.amount,
      currency: originalCurrency, requirePresetAccount: true, subCategory: tx.subCategory ?? "" });
  }

  function transactionEffects(tx: LedgerTransaction, previous?: LedgerTransaction) {
    const allAccounts = [...accounts.value, ...debtAccounts.value];
    const source = allAccounts.find(account => account.name === tx.account);
    const target = tx.type === 2 ? allAccounts.find(account => account.name === tx.toAccount)
      : tx.type === 3 ? debtAccounts.value.find(account => account.name === tx.debtAccount) : undefined;
    if (!source || source === target || ((tx.type === 2 || tx.type === 3) && !target)) return;

    const exchange = tx.transferExchange;
    if (exchange) {
      if (tx.type !== 2 || !target || exchange.fromCurrency !== source.currency || exchange.toCurrency !== target.currency ||
          source.currency === target.currency || tx.currency !== source.currency) return;
      const sent = toAccountCents(tx.amount);
      const received = transferCreditCents(tx.amount, exchange);
      if (sent / 100 !== tx.amount || !Number.isSafeInteger(received) || received <= 0 || received > 1e14) return;
      return [
        { accountId: source.id, cents: sent * (source.category === "信用账户" ? 1 : -1) },
        { accountId: target.id, cents: received * (target.category === "信用账户" ? -1 : 1) },
      ];
    }

    const entryCurrency = tx.currency ?? "CNY";
    const originalCurrency = tx.originalCurrency ?? entryCurrency;
    const originalAmount = tx.originalAmount ?? tx.amount;
    const historical = previous && (previous.currency ?? "CNY") === entryCurrency &&
      (previous.originalCurrency ?? previous.currency ?? "CNY") === originalCurrency ? previous : undefined;
    function effectFor(account: AssetAccount | DebtAccount, direction: number): BalanceEffect {
      const sign = direction * (account.category === "信用账户" ? -1 : 1);
      const prior = historical?.balanceEffects?.find(effect => effect.accountId === account.id);
      if (historical && prior && prior.cents && historical.amount === tx.amount &&
          (historical.originalAmount ?? historical.amount) === originalAmount) {
        return { ...prior, cents: Math.abs(prior.cents) * sign };
      }
      if (account.currency === originalCurrency) return { accountId: account.id, cents: toAccountCents(originalAmount) * sign };
      if (account.currency === entryCurrency) return { accountId: account.id, cents: toAccountCents(tx.amount) * sign };

      const priorRequested = historical?.debtAccount === account.name ? historical?.repaymentRequestedCents : undefined;
      const priorCents = priorRequested ?? (prior && Math.abs(prior.cents));
      // A legacy record can supply only the effective rate inferred from its rounded delta.
      const rateForCurrency = historical?.balanceEffects?.find(effect => effect.rateFromEntry !== undefined &&
        allAccounts.some(item => item.id === effect.accountId && item.currency === account.currency))?.rateFromEntry;
      const rateFromEntry = prior?.rateFromEntry ?? rateForCurrency ?? (historical && priorCents
        ? priorCents / 100 / historical.amount : convertAmount(1, entryCurrency, account.currency));
      return { accountId: account.id, cents: convertToAccountCents(tx.amount, rateFromEntry) * sign, rateFromEntry };
    }

    const effects = [effectFor(source, tx.type === 1 ? 1 : -1)];
    if (target) effects.push(effectFor(target, 1));
    if (effects.every(({ cents }) => Number.isSafeInteger(cents) && Math.abs(cents) <= 2e14)) return effects;
  }

  function changeTransaction(payload?: Omit<LedgerTransaction, "id">, editId?: string) {
    const previous = editId ? transactions.value.find(tx => tx.id === editId) : undefined;
    if (editId && !previous) return false;

    const newTx: LedgerTransaction | undefined = payload && {
      ...payload, id: editId ?? `tx-${crypto.randomUUID()}`, book: payload.book ?? previous?.book ?? currentBook.value,
      currency: payload.currency ?? baseCurrency.value, occurrence: previous?.occurrence ?? payload.occurrence,
    };
    if (newTx && !newTx.balanceAdjustment && !newTx.transferExchange && newTx.exchangeRate !== undefined && newTx.originalAmount !== undefined) {
      const unchangedQuote = previous && previous.originalAmount === newTx.originalAmount &&
        previous.originalCurrency === newTx.originalCurrency && previous.exchangeRate === newTx.exchangeRate &&
        previous.currency === newTx.currency;
      newTx.amount = unchangedQuote ? previous.amount : convertToAccountCents(
        newTx.originalAmount, newTx.exchangeRate, currencyUnitCents(newTx.currency ?? "CNY")
      ) / 100;
      if (!Number.isFinite(newTx.amount) || newTx.amount <= 0 || newTx.amount > 1e12) return false;
    }
    if (newTx?.occurrence && transactions.value.some(tx => tx.id !== editId && tx.occurrence === newTx.occurrence)) return false;
    const sameAmounts = previous && newTx && previous.type === newTx.type && previous.account === newTx.account &&
      previous.toAccount === newTx.toAccount && previous.debtAccount === newTx.debtAccount &&
      (previous.originalAmount ?? previous.amount) === (newTx.originalAmount ?? newTx.amount) &&
      (previous.originalCurrency ?? previous.currency ?? "CNY") === (newTx.originalCurrency ?? newTx.currency) &&
      previous.exchangeRate === newTx.exchangeRate && previous.amount === newTx.amount &&
      previous.transferExchange?.rate === newTx.transferExchange?.rate &&
      previous.transferExchange?.fromCurrency === newTx.transferExchange?.fromCurrency &&
      previous.transferExchange?.toCurrency === newTx.transferExchange?.toCurrency &&
      previous.transferExchange?.settlementUnit === newTx.transferExchange?.settlementUnit &&
      (previous.currency ?? "CNY") === newTx.currency;
    if (sameAmounts && newTx && previous) {
      newTx.amount = previous.amount;
      newTx.currency = previous.currency ?? "CNY";
      newTx.balanceEffects = previous.balanceEffects;
      newTx.repaymentRequestedCents = previous.repaymentRequestedCents;
    }

    const byDate = (left: LedgerTransaction, right: LedgerTransaction) => right.date.localeCompare(left.date);
    const before = [...transactions.value].sort(byDate);
    const after = previous
      ? before.flatMap(tx => tx.id === editId ? (newTx ? [newTx] : []) : [tx])
      : newTx ? [newTx, ...before] : before;
    after.sort(byDate);

    if (!sameAmounts) {
      const removed = previous ? previous.balanceEffects ?? transactionEffects(previous) : [];
      const added = newTx ? (newTx.balanceAdjustment ? newTx.balanceEffects : transactionEffects(newTx, previous)) : [];
      if (!removed || !added || added.some(effect => !effect.cents)) return false;
      if (newTx) {
        newTx.balanceEffects = added;
        newTx.repaymentRequestedCents = undefined;
      }
      const involved = [...accounts.value, ...debtAccounts.value];
      const balances = new Map<string, number>();
      const accountById = new Map(involved.map(account => [account.id, account]));
      for (const [effects, sign] of [[removed, -1], [added, 1]] as const) {
        for (const { accountId, cents } of effects) {
          const account = accountById.get(accountId);
          if (!account) return false;
          const balance = balances.get(accountId) ?? toAccountCents(account.balance);
          balances.set(accountId, balance + sign * cents);
        }
      }
      if ([...balances.values()].some(cents => !Number.isSafeInteger(cents) || Math.abs(cents) > 1e14)) return false;
      for (const [accountId, balance] of balances) accountById.get(accountId)!.balance = balance / 100;
    }

    if (!newTx && previous?.occurrence && !skippedOccurrences.value.includes(previous.occurrence)) {
      skippedOccurrences.value.push(previous.occurrence);
    }
    transactions.value = after;
    return true;
  }

  function addTransaction(payload: Omit<LedgerTransaction, "id">, editId?: string) {
    return changeTransaction(payload, editId);
  }

  function deleteTransaction(id: string) {
    return changeTransaction(undefined, id);
  }

  function calibrateBalance(accountId: string, target: number, includeInCashFlow: boolean) {
    if (!walletReady.value || savingWallet.value || resettingWallet.value || walletError.value) return false;
    const account = [...accounts.value, ...debtAccounts.value].find(item => item.id === accountId);
    const targetCents = Math.round(target * 100);
    if (!account || !Number.isSafeInteger(targetCents) || Math.abs(target) > 1e12 ||
        targetCents / 100 !== target) return false;
    const cents = targetCents - Math.round(account.balance * 100);
    const originalAmount = Math.abs(cents) / 100;
    if (!cents || originalAmount > 1e12) return false;
    const type = (account.category === "信用账户" ? cents < 0 : cents > 0) ? 1 : 0;
    const currency = includeInCashFlow ? baseCurrency.value : account.currency;
    const rate = convertAmount(1, account.currency, currency);
    const amount = includeInCashFlow ? convertToAccountCents(originalAmount, rate, currencyUnitCents(currency)) / 100 : originalAmount;
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12) return false;

    return changeTransaction({
      name: "余额校准", category: includeInCashFlow ? "未分类" : "余额校准",
      date: walletToday(), account: account.name, type, icon: "#icon-duizhangdan", remark: "",
      amount, currency, originalAmount, originalCurrency: account.currency,
      exchangeRate: currency === account.currency ? undefined : rate,
      balanceAdjustment: includeInCashFlow ? "cash-flow" : "balance-only",
      balanceEffects: [{ accountId, cents }],
    });
  }

  function toggleReminderPaid(id: string) {
    const legacy = reminders.value.find(reminder => reminder.id === id);
    if (legacy) {
      legacy.paid = !legacy.paid;
      return;
    }
    const index = dismissedReminders.value.indexOf(id);
    if (index >= 0) dismissedReminders.value.splice(index, 1);
    else dismissedReminders.value.push(id);
  }

  function toggleSelectedDate(dateStr: string) {
    selectedDate.value = selectedDate.value === dateStr ? null : dateStr;
  }

  /* ── 账本管理 ── */
  function createBook(payload: { name: string; description?: string; currency?: CurrencyCode }) {
    const cleanName = payload.name.trim();
    if (!cleanName || bookList.value.some((b) => b.name === cleanName)) return false;
    bookList.value.push({
      id: `book-${crypto.randomUUID()}`,
      name: cleanName,
      description: payload.description?.trim() || "自定义独立账本空间",
      currency: payload.currency || baseCurrency.value,
    });
    categoryByBook.value[cleanName] = cloneCategoryList(categoryMetaList);
    return true;
  }

  function updateBook(
    oldName: string,
    payload: { name: string; description?: string; currency?: CurrencyCode }
  ) {
    const target = bookList.value.find((b) => b.name === oldName);
    if (!target) return false;
    const cleanName = payload.name.trim();
    if (!cleanName) return false;
    if (cleanName !== oldName && bookList.value.some((b) => b.name === cleanName)) {
      return false;
    }

    if (cleanName !== oldName) {
      categoryByBook.value[cleanName] = getCategoriesForBook(oldName);
      delete categoryByBook.value[oldName];
      for (const tx of transactions.value) {
        if ((tx.book || "默认账本") === oldName) {
          tx.book = cleanName;
        }
      }
      for (const rule of periodicRules.value) if (rule.book === oldName) rule.book = cleanName;
      if (currentBook.value === oldName) {
        currentBook.value = cleanName;
      }
    }
    target.name = cleanName;
    if (payload.description !== undefined) {
      target.description = payload.description.trim() || "个人独立账本空间";
    }
    if (payload.currency) {
      target.currency = payload.currency;
    }
    return true;
  }

  function deleteBook(name: string) {
    if (bookList.value.length <= 1 || periodicRules.value.some(rule => rule.book === name) ||
      transactions.value.some((tx) => (tx.book || "默认账本") === name)) return false;
    const idx = bookList.value.findIndex((b) => b.name === name);
    if (idx === -1) return false;
    bookList.value.splice(idx, 1);
    delete categoryByBook.value[name];
    if (currentBook.value === name) {
      currentBook.value = bookList.value[0].name;
    }
    return true;
  }

  /* ── 分账本一二级分类管理 ── */
  function addCategory(
    bookName: string,
    payload: { name: string; icon: string; type: 0 | 1; subCategories?: SubCategoryMeta[] }
  ) {
    const cleanName = payload.name.trim();
    if (!cleanName) return false;
    const list = getCategoriesForBook(bookName);
    if (list.some((c) => c.type === payload.type && c.name === cleanName)) return false;

    const icon = payload.icon || "#icon-duizhangdan";
    const cleanSubs = (payload.subCategories || [])
      .map((s) => ({ name: s.name.trim(), icon: s.icon || icon }))
      .filter((s, idx, arr) => Boolean(s.name) && arr.findIndex((x) => x.name === s.name) === idx);
    list.push({
      name: cleanName,
      icon,
      type: payload.type,
      subCategories: cleanSubs.length ? cleanSubs : [{ name: `默认${cleanName}`, icon }],
    });
    return true;
  }

  function updateCategory(
    bookName: string,
    type: 0 | 1,
    oldName: string,
    payload: { name: string; icon?: string }
  ) {
    const cleanName = payload.name.trim();
    if (!cleanName) return false;
    const list = getCategoriesForBook(bookName);
    const target = list.find((c) => c.type === type && c.name === oldName);
    if (!target) return false;
    if (cleanName !== oldName && list.some((c) => c.type === type && c.name === cleanName)) {
      return false;
    }

    target.name = cleanName;
    if (payload.icon) target.icon = payload.icon;

    if (cleanName !== oldName || payload.icon) {
      for (const rule of periodicRules.value) {
        if ((rule.book ?? currentBook.value) === bookName && rule.category === oldName && (rule.kind === "收入" ? 1 : 0) === type) {
          rule.category = cleanName;
          if (payload.icon) rule.iconSvg = payload.icon;
        }
      }
      for (const tx of transactions.value) {
        if ((tx.book || "默认账本") === bookName && tx.type === type && tx.category === oldName) {
          tx.category = cleanName;
          if (payload.icon) tx.icon = payload.icon;
        }
      }
    }
    return true;
  }

  function deleteCategory(bookName: string, type: 0 | 1, categoryName: string) {
    const list = getCategoriesForBook(bookName);
    const sameTypeCount = list.filter((c) => c.type === type).length;
    if (sameTypeCount <= 1) return false;
    const idx = list.findIndex((c) => c.type === type && c.name === categoryName);
    if (idx === -1) return false;
    list.splice(idx, 1);
    return true;
  }

  function addSubCategory(
    bookName: string,
    type: 0 | 1,
    parentName: string,
    payload: { name: string; icon?: string }
  ) {
    const cleanSub = payload.name.trim();
    if (!cleanSub) return false;
    const parent = getCategoriesForBook(bookName).find(
      (c) => c.type === type && c.name === parentName
    );
    if (!parent || parent.subCategories.some((s) => s.name === cleanSub)) return false;
    parent.subCategories.push({
      name: cleanSub,
      icon: payload.icon || parent.icon,
    });
    return true;
  }

  function updateSubCategory(
    bookName: string,
    type: 0 | 1,
    parentName: string,
    oldSub: string,
    payload: { name: string; icon?: string }
  ) {
    const cleanSub = payload.name.trim();
    if (!cleanSub) return false;
    const parent = getCategoriesForBook(bookName).find(
      (c) => c.type === type && c.name === parentName
    );
    if (!parent) return false;
    const target = parent.subCategories.find((s) => s.name === oldSub);
    if (!target) return false;
    if (cleanSub !== oldSub && parent.subCategories.some((s) => s.name === cleanSub)) return false;
    target.name = cleanSub;
    if (payload.icon) target.icon = payload.icon;

    if (bookName === currentBook.value && (cleanSub !== oldSub || payload.icon)) {
      for (const tx of transactions.value) {
        if ((tx.book || "默认账本") === bookName && tx.type === type && tx.category === parentName && tx.subCategory === oldSub) {
          tx.subCategory = cleanSub;
          if (payload.icon) tx.icon = payload.icon;
        }
      }
    }
    return true;
  }

  function deleteSubCategory(bookName: string, type: 0 | 1, parentName: string, subName: string) {
    const parent = getCategoriesForBook(bookName).find(
      (c) => c.type === type && c.name === parentName
    );
    if (!parent || parent.subCategories.length <= 1) return false;
    const idx = parent.subCategories.findIndex((s) => s.name === subName);
    if (idx === -1) return false;
    parent.subCategories.splice(idx, 1);
    return true;
  }

  /* ── 汇率管理 ── */
  function updateExchangeRate(code: CurrencyCode, rateToCny: number) {
    if (code === "CNY" || !Number.isFinite(rateToCny) || rateToCny <= 0 || rateToCny > 1e6) return false;
    if (!exchangeRates.value.some((item) => item.code === code)) return false;
    rateOverrides.value[code] = { rateToCny, updatedAt: new Date().toISOString() };
    return true;
  }

  function resetExchangeRates() {
    rateOverrides.value = {};
  }

  /* ── 账户管理与账户主货币设置 ── */
  function getAccountCurrency(accountName: string): CurrencyCode {
    const asset = accounts.value.find((a) => a.name === accountName);
    if (asset) return asset.currency;
    const debt = debtAccounts.value.find((d) => d.name === accountName);
    if (debt) return debt.currency;
    return baseCurrency.value;
  }

  function getAccountCurrencyChangeError(id: string, currency: CurrencyCode) {
    const account = [...accounts.value, ...debtAccounts.value].find(item => item.id === id);
    if (!account) return "该账户不存在。";
    if (account.currency === currency) return "";
    if (transactions.value.some(tx => [tx.account, tx.toAccount, tx.debtAccount].includes(account.name))) {
      return "该账户已有流水。更换币种请使用另一个币种账户并记一笔转账。";
    }
    if (account.category === "信用账户" && (account.billing?.statements.length || account.billing?.installments.length)) {
      return "该账户已有账单或分期，暂不能更换币种。";
    }
    return "";
  }

  function updateAccountCurrency(
    group: "asset" | "debt",
    id: string,
    currency: CurrencyCode
  ) {
    const groupAccounts: Array<AssetAccount | DebtAccount> = group === "asset" ? accounts.value : debtAccounts.value;
    const target = groupAccounts.find(item => item.id === id);
    if (!target || getAccountCurrencyChangeError(id, currency)) return false;
    target.currency = currency;
    return true;
  }

  function updateAccountMeta(
    group: "asset" | "debt",
    id: string,
    payload: {
      name: string;
      remark?: string;
      currency: CurrencyCode;
      path?: string;
      type?: AssetAccount["type"];
      category?: AssetAccount["category"];
      repayDay?: number;
    }
  ) {
    const cleanName = payload.name.trim();
    if (!cleanName) return false;
    const list: Array<AssetAccount | DebtAccount> =
      group === "asset" ? accounts.value : debtAccounts.value;
    const target = list.find((item) => item.id === id);
    if (!target) return false;
    if (getAccountCurrencyChangeError(id, payload.currency)) return false;
    if ([...accounts.value, ...debtAccounts.value].some((item) => item.id !== id && item.name === cleanName)) return false;

    const oldName = target.name;
    target.name = cleanName;
    if (payload.remark !== undefined) {
      target.remark = payload.remark.trim() || target.remark;
    }
    target.currency = payload.currency;
    if (payload.path) {
      target.path = payload.path;
    }
    if (target.category === "信用账户" && target.repayDay !== payload.repayDay) {
      target.repayDay = payload.repayDay;
      target.repayTrackedOn = payload.repayDay ? today.value : undefined;
    }
    if (group === "asset" && "type" in target) {
      if (payload.category) target.category = payload.category;
      if (payload.type) target.type = payload.type;
    }

    if (cleanName !== oldName) {
      for (const tx of transactions.value) {
        if (tx.account === oldName) tx.account = cleanName;
        if (tx.toAccount === oldName) tx.toAccount = cleanName;
        if (tx.debtAccount === oldName) tx.debtAccount = cleanName;
      }
      for (const rule of periodicRules.value) {
        if (rule.account === oldName) rule.account = cleanName;
      }
    }
    return true;
  }

  function createAccount(payload: {
    group: "asset" | "debt";
    category?: AccountCategory;
    name: string;
    remark?: string;
    type?: AssetAccount["type"];
    path?: string;
    currency: CurrencyCode;
    balance?: number;
    repayDay?: number;
  }) {
    const cleanName = payload.name.trim();
    if (!cleanName) return false;
    if ([...accounts.value, ...debtAccounts.value].some((item) => item.name === cleanName)) return false;

    const safeBalance = Number.isFinite(payload.balance)
      ? Math.max(0, Number((payload.balance || 0).toFixed(2)))
      : 0;

    if (payload.group === "asset") {
      const cat: AssetAccount["category"] =
        payload.category === "充值账户" || payload.category === "理财账户"
          ? payload.category
          : "资金账户";
      const resolvedType: AssetAccount["type"] =
        cat === "充值账户" ? "充值账户" : cat === "理财账户" ? "理财账户" : payload.type || "储蓄卡";
      accounts.value.push({
        id: `acc-${crypto.randomUUID()}`,
        name: cleanName,
        remark: payload.remark?.trim() || `${payload.currency} ${cat}`,
        type: resolvedType,
        category: cat,
        path: payload.path || "#icon-chongqianbao",
        balance: safeBalance,
        currency: payload.currency,
      });
    } else {
      debtAccounts.value.push({
        id: `debt-${crypto.randomUUID()}`,
        name: cleanName,
        remark: payload.remark?.trim() || `${payload.currency} 信用账户`,
        category: "信用账户",
        repayDay: payload.repayDay,
        repayTrackedOn: payload.repayDay ? today.value : undefined,
        path: payload.path || "#icon-duizhangdan",
        balance: safeBalance,
        currency: payload.currency,
      });
    }
    return true;
  }

  /* ── 跨账本全局标签管理与统计 ── */
  function addTag(payload: { name: string; color?: string; description?: string }) {
    const cleanName = payload.name.trim();
    if (!cleanName || tags.value.some((t) => t.name === cleanName)) return false;
    tags.value.push({
      id: `tag-${crypto.randomUUID()}`,
      name: cleanName,
      color: payload.color || tagColorPresets[0].color,
      description: payload.description?.trim() || "跨所有账本通用标签",
    });
    return true;
  }

  function updateTag(
    id: string,
    payload: { name: string; color?: string; description?: string }
  ) {
    const target = tags.value.find((t) => t.id === id);
    if (!target) return false;
    const cleanName = payload.name.trim();
    if (!cleanName) return false;
    if (tags.value.some((t) => t.id !== id && t.name === cleanName)) return false;

    const oldName = target.name;
    target.name = cleanName;
    if (payload.color) target.color = payload.color;
    if (payload.description !== undefined) {
      target.description = payload.description.trim() || "跨所有账本通用标签";
    }

    if (cleanName !== oldName) {
      for (const tx of transactions.value) {
        if (tx.tags?.includes(oldName)) {
          tx.tags = tx.tags.map((name) => (name === oldName ? cleanName : name));
        }
      }
    }
    return true;
  }

  function deleteTag(id: string) {
    const idx = tags.value.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    const removedName = tags.value[idx].name;
    tags.value.splice(idx, 1);
    for (const tx of transactions.value) {
      if (tx.tags?.includes(removedName)) {
        tx.tags = tx.tags.filter((name) => name !== removedName);
      }
    }
    return true;
  }

  function getTagUsageCount(tagName: string) {
    return transactions.value.filter((tx) => tx.tags?.includes(tagName)).length;
  }

  function getTagStats(
    targetType: 0 | 1,
    bookNames?: string[],
    datePrefix = currentMonth.value
  ) {
    const allowedBooks = bookNames ? new Set(bookNames) : null;
    const tagMap = new Map<string, { amount: number; count: number }>();

    for (const tx of reportTransactions.value) {
      if (tx.type !== targetType || !tx.tags?.length) continue;
      if (datePrefix && !tx.date.startsWith(datePrefix)) continue;
      if (allowedBooks && !allowedBooks.has(tx.book || "默认账本")) continue;
      for (const tagName of tx.tags) {
        const cur = tagMap.get(tagName) || { amount: 0, count: 0 };
        cur.amount += reportAmount(tx);
        cur.count += 1;
        tagMap.set(tagName, cur);
      }
    }

    const totalTaggedAmount = Array.from(tagMap.values()).reduce((s, v) => s + v.amount, 0) || 1;
    const metaMap = new Map(tags.value.map((t) => [t.name, t]));

    return Array.from(tagMap.entries())
      .map(([name, info]) => {
        const meta = metaMap.get(name);
        return {
          name,
          color: meta?.color || MONEY_COLORS.transfer,
          amount: Number(info.amount.toFixed(2)),
          count: info.count,
          share: (info.amount / totalTaggedAmount) * 100,
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }

  return {
    accounts,
    debtAccounts,
    creditDebt,
    creditOverpayment,
    monthlyBudget,
    bookList,
    currentBook,
    books,
    currentBookMeta,
    categoryByBook,
    currentCategories,
    getCategoriesForBook,
    baseCurrency,
    weekStart,
    billReminder,
    budgetReminder,
    desktopReminders,
    exchangeRates,
    marketRates,
    ratesLoading,
    syncMarketRates,
    readMarketRates,
    currentMonth,
    showDemoTrends,
    categoryLimits,
    periodicRules,
    bookedOccurrences,
    currentReminders,
    today,
    refreshWalletDay,
    refreshScheduledWallet,
    createBackup,
    revisionForSync,
    readBackup,
    restoreBackup,
    walletReady,
    loadingWallet,
    savingWallet,
    resettingWallet,
    walletError,
    walletConflict,
    loadWallet,
    saveWallet,
    resetWallet,
    tags,
    searchQuery,
    selectedDate,
    calendarMode,
    calendarYear,
    calendarMonth,
    selectedYearMonth,
    activeMonthPrefix,
    activePeriodPrefix,
    activePeriodLabel,
    isAnnualOverview,
    recordModalOpen,
    recordPreset,
    sidebarCollapsed,
    transactions,
    currentBookTransactions,
    reportTransactions,
    reportAmount,
    transferReceivedAmount,
    reminders,
    totalAssets,
    netWorth,
    monthlyExpense,
    monthlyIncome,
    remainingBudget,
    budgetUsedPercent,
    savingsRate,
    activePeriodExpense,
    activePeriodIncome,
    activePeriodBudget,
    activeRemainingBudget,
    activeBudgetUsedPercent,
    activeSavingsRate,
    categoryBreakdown,
    activeCategoryBreakdown,
    getCategoryHierarchy,
    dailyCashflowSeries,
    activeCashflowSeries,
    setCalendarMode,
    setCalendarMonth,
    shiftCalendarPeriod,
    toggleSelectedYearMonth,
    resetCalendarToToday,
    openRecordModal,
    closeRecordModal,
    addTransaction,
    openTransactionEdit,
    openRuleOccurrence,
    deleteTransaction,
    calibrateBalance,
    toggleReminderPaid,
    toggleSelectedDate,
    createBook,
    updateBook,
    deleteBook,
    addCategory,
    updateCategory,
    deleteCategory,
    addSubCategory,
    updateSubCategory,
    deleteSubCategory,
    updateExchangeRate,
    resetExchangeRates,
    getRateToCny,
    convertAmount,
    formatCurrency,
    getAccountCurrency,
    updateAccountCurrency,
    getAccountCurrencyChangeError,
    updateAccountMeta,
    createAccount,
    addTag,
    updateTag,
    deleteTag,
    getTagUsageCount,
    getTagStats,
  };
});
