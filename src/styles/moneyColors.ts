/**
 * 全局交易四色语义常量（支出 / 收入 / 转账 / 还款）
 * 统一服务于 CSS 变量同步、ECharts 图表配色、SVG 滤镜与预设标签色标。
 */
export const MONEY_COLORS = {
  expense: "#E8807B",
  expenseBg: "rgb(252, 232, 231)",
  expenseSoft: "rgba(232, 128, 123, 0.35)",

  income: "#6CDFB7",
  incomeBg: "rgb(221, 240, 233)",
  incomeInk: "#218F6A",

  transfer: "#6D59FE",
  transferBg: "rgb(224, 220, 248)",

  repay: "#4CA4FF",
  repayBg: "rgb(220, 234, 246)",

  neutralIcon: "#4B5563",
  accent: "#E14C2E",
  amber: "#F2B05E",
} as const;

export const MONEY_CHART_PALETTE_EXPENSE = [
  MONEY_COLORS.expense,
  MONEY_COLORS.transfer,
  MONEY_COLORS.repay,
  MONEY_COLORS.income,
  MONEY_COLORS.amber,
  "#94A3B8",
  "#CBD5E1",
] as const;

export const MONEY_CHART_PALETTE_INCOME = [
  MONEY_COLORS.income,
  MONEY_COLORS.repay,
  MONEY_COLORS.transfer,
  MONEY_COLORS.amber,
  "#94A3B8",
] as const;

export const MONEY_CHANNEL_PALETTE = [
  MONEY_COLORS.expense,
  MONEY_COLORS.transfer,
  MONEY_COLORS.repay,
  MONEY_COLORS.income,
] as const;

export function applyMoneyColorCssVars(): void {
  if (typeof document === "undefined") return;
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--ht-money-expense", MONEY_COLORS.expense);
  rootStyle.setProperty("--ht-money-expense-bg", MONEY_COLORS.expenseBg);
  rootStyle.setProperty("--ht-money-income", MONEY_COLORS.income);
  rootStyle.setProperty("--ht-money-income-bg", MONEY_COLORS.incomeBg);
  rootStyle.setProperty("--ht-money-income-ink", MONEY_COLORS.incomeInk);
  rootStyle.setProperty("--ht-money-transfer", MONEY_COLORS.transfer);
  rootStyle.setProperty("--ht-money-transfer-bg", MONEY_COLORS.transferBg);
  rootStyle.setProperty("--ht-money-repay", MONEY_COLORS.repay);
  rootStyle.setProperty("--ht-money-repay-bg", MONEY_COLORS.repayBg);
}
