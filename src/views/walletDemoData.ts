export const demoMonth = "2026 年 11 月";

export const weekLabels = ["1–7 日", "8–14 日", "15–21 日", "22–28 日", "29–30 日"];

const expenseRows = [
  { name: "住房", weeks: [3200, 0, 0, 0, 0], limit: 3500, icon: "House" },
  { name: "餐饮", weeks: [440, 460, 400, 440, 120], limit: 1800, icon: "Bowl" },
  { name: "交通", weeks: [100, 110, 140, 120, 50], limit: 800, icon: "Van" },
  { name: "购物", weeks: [275, 65, 180, 355, 95], limit: 1200, icon: "ShoppingBag" },
  { name: "娱乐", weeks: [65, 50, 100, 100, 65], limit: 600, icon: "Headset" },
] as const;

const incomeRows = [
  { name: "工资", weeks: [12500, 0, 0, 0, 0] },
  { name: "兼职", weeks: [0, 0, 1450, 0, 0] },
  { name: "其他收入", weeks: [0, 0, 0, 350, 0] },
];

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

export const budgetCategories = expenseRows.map(row => ({ ...row, amount: sum(row.weeks) }));

function summarize(rows: readonly { name: string; weeks: readonly number[] }[]) {
  const categories = rows.map(row => ({ name: row.name, amount: sum(row.weeks) }));
  return {
    categories,
    total: sum(categories.map(category => category.amount)),
    byWeek: weekLabels.map((_, index) => sum(rows.map(row => row.weeks[index]))),
  };
}

export const spending = {
  支出: summarize(expenseRows),
  收入: summarize(incomeRows),
};

export const billingRules = [
  { name: "房租", kind: "支出", category: "住房", account: "招商银行", day: 1, amount: 3200, icon: "House", active: true },
  { name: "手机话费", kind: "支出", category: "通信", account: "微信钱包", day: 5, amount: 79, icon: "Iphone", active: true },
  { name: "工资", kind: "收入", category: "工资", account: "招商银行", day: 10, amount: 12500, icon: "Wallet", active: true },
  { name: "视频会员", kind: "支出", category: "娱乐", account: "微信钱包", day: 18, amount: 25, icon: "VideoPlay", active: true },
  { name: "健身会员", kind: "支出", category: "运动", account: "中信银行", day: 20, amount: 199, icon: "Timer", active: false },
] as const;
