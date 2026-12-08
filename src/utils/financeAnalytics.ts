import { monthlyDueDate, shiftMonth } from "../../server/src/walletSchedule";
import { toAccountCents } from "../../server/src/walletMoney";

export interface ChangeComparison {
  current: number;
  previous: number;
  delta: number;
  percent: number | null;
  hasBaseline: boolean;
}

export function calcChangeComparison(current: number, previous: number): ChangeComparison {
  const delta = Number((current - previous).toFixed(2));
  if (!Number.isFinite(current) || !Number.isFinite(previous) || Math.abs(previous) < 0.005) {
    return { current, previous, delta, percent: null, hasBaseline: false };
  }
  const percent = Number((((current - previous) / Math.abs(previous)) * 100).toFixed(1));
  return { current, previous, delta, percent, hasBaseline: true };
}

export interface NetWorthAccountInput {
  id: string;
  name: string;
  balance: number;
  currency: string;
  isDebt: boolean;
}

export interface NetWorthTxInput {
  date: string;
  type: 0 | 1 | 2 | 3;
  amount: number;
  currency?: string;
  account: string;
  toAccount?: string;
  debtAccount?: string;
  balanceAdjustment?: "balance-only" | "cash-flow";
  balanceEffects?: Array<{ accountId: string; cents: number }>;
}

export interface NetWorthPoint {
  period: string;
  endDate: string;
  label: string;
  totalAssets: number;
  totalDebts: number;
  netWorth: number;
}

function inferEffectsForLegacyTx(
  tx: NetWorthTxInput,
  byName: Map<string, NetWorthAccountInput>,
  convert: (amount: number, from: string, to: string) => number
): Array<{ accountId: string; cents: number }> {
  if (tx.balanceEffects?.length) return tx.balanceEffects;
  const source = byName.get(tx.account);
  if (!source) return [];
  const entryCurrency = tx.currency || "CNY";
  const toCentsFor = (account: NetWorthAccountInput, direction: number) => {
    const converted = account.currency === entryCurrency
      ? tx.amount
      : convert(tx.amount, entryCurrency, account.currency);
    if (!Number.isFinite(converted)) return 0;
    const sign = direction * (account.isDebt ? -1 : 1);
    return toAccountCents(converted) * sign;
  };
  const effects: Array<{ accountId: string; cents: number }> = [
    { accountId: source.id, cents: toCentsFor(source, tx.type === 1 ? 1 : -1) },
  ];
  const targetName = tx.type === 2 ? tx.toAccount : tx.type === 3 ? tx.debtAccount : undefined;
  const target = targetName ? byName.get(targetName) : undefined;
  if (target && target.id !== source.id) {
    effects.push({ accountId: target.id, cents: toCentsFor(target, 1) });
  }
  return effects.filter((e) => e.cents !== 0);
}

/**
 * 基于当前账户余额与历史流水，按月末节点反向精确还原净资产、总资产与总负债曲线。
 */
export function buildMonthlyNetWorthHistory(
  accounts: NetWorthAccountInput[],
  transactions: NetWorthTxInput[],
  months: string[],
  today: string,
  baseCurrency: string,
  convert: (amount: number, from: string, to: string) => number
): NetWorthPoint[] {
  if (!months.length) return [];

  const byId = new Map(accounts.map((acc) => [acc.id, acc]));
  const byName = new Map(accounts.map((acc) => [acc.name, acc]));
  const currentCents = new Map(accounts.map((acc) => [acc.id, toAccountCents(acc.balance)]));

  const normalizedTx = transactions
    .map((tx) => ({
      date: tx.date,
      effects: inferEffectsForLegacyTx(tx, byName, convert),
    }))
    .filter((item) => item.effects.length > 0);

  return months.map((ym) => {
    const monthEnd = monthlyDueDate(ym, 31);
    const endDate = ym === today.slice(0, 7) ? today : monthEnd;

    // 反向扣减所有发生在该节点之后的变动
    const snapshot = new Map(currentCents);
    for (const tx of normalizedTx) {
      if (tx.date > endDate) {
        for (const effect of tx.effects) {
          if (!byId.has(effect.accountId)) continue;
          snapshot.set(effect.accountId, (snapshot.get(effect.accountId) ?? 0) - effect.cents);
        }
      }
    }

    let assetsSum = 0;
    let debtsSum = 0;
    for (const acc of accounts) {
      const bal = (snapshot.get(acc.id) ?? 0) / 100;
      const converted = acc.currency === baseCurrency ? bal : convert(bal, acc.currency, baseCurrency);
      if (!Number.isFinite(converted)) continue;
      if (acc.isDebt) {
        if (converted > 0) debtsSum += converted;
        else if (converted < 0) assetsSum += -converted;
      } else {
        assetsSum += converted;
      }
    }

    const totalAssets = Number(assetsSum.toFixed(2));
    const totalDebts = Number(debtsSum.toFixed(2));
    const netWorth = Number((totalAssets - totalDebts).toFixed(2));
    const [y, m] = ym.split("-");
    return {
      period: ym,
      endDate,
      label: `${y.slice(2)}/${Number(m)}月`,
      totalAssets,
      totalDebts,
      netWorth,
    };
  });
}

export function recentMonthList(endMonth: string, count: number): string[] {
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    result.push(shiftMonth(endMonth, -i));
  }
  return result;
}
