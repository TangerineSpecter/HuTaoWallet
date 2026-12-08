import { monthlyDueDate, shiftMonth } from "../../server/src/walletSchedule";
import type { DebtAccount, LedgerTransaction } from "@/store/ledger";

export interface CreditStatement {
  closedOn: string;
  dueOn: string;
  amountCents: number;
}

export interface CreditInstallment {
  id: string;
  name: string;
  firstDueOn: string;
  months: number;
  principalCents: number;
  feeCents: number;
}

export interface CreditBilling {
  closingDay: number;
  statements: CreditStatement[];
  installments: CreditInstallment[];
}

export function nextMonthlyDate(after: string, day: number) {
  const month = after.slice(0, 7);
  const current = monthlyDueDate(month, day);
  return current > after ? current : monthlyDueDate(shiftMonth(month, 1), day);
}

export function lastMonthlyDate(through: string, day: number) {
  const month = through.slice(0, 7);
  const current = monthlyDueDate(month, day);
  return current <= through ? current : monthlyDueDate(shiftMonth(month, -1), day);
}

export function installmentSchedule(plan: CreditInstallment) {
  const month = plan.firstDueOn.slice(0, 7);
  const day = Number(plan.firstDueOn.slice(-2));
  const share = (total: number, index: number) => Math.floor(total / plan.months) + Number(index < total % plan.months);
  return Array.from({ length: plan.months }, (_, index) => ({
    dueOn: monthlyDueDate(shiftMonth(month, index), day),
    principalCents: share(plan.principalCents, index),
    feeCents: share(plan.feeCents, index),
  }));
}

export function statementProgress(statement: CreditStatement, account: DebtAccount, transactions: LedgerTransaction[], today: string) {
  let paid = 0;
  let unverified = 0;
  for (const tx of transactions) {
    // 还款类型，以及直接转入信用账户的转账，都视为对信用卡的还款。
    const repayment = (tx.type === 3 && tx.debtAccount === account.name) ||
      (tx.type === 2 && tx.toAccount === account.name);
    if (!repayment || tx.date <= statement.closedOn || tx.date > today) continue;
    const effect = tx.balanceEffects?.find(item => item.accountId === account.id);
    if (effect) paid += Math.max(0, -effect.cents);
    else unverified++;
  }
  return { remaining: Math.max(0, statement.amountCents - paid), unverified };
}
