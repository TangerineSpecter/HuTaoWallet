import assert from "node:assert/strict";
import { createServer as createHttpServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { createPinia } from "pinia";
import { createServer as createViteServer } from "vite";
import Fastify from "fastify";
import { openMigratedDatabase } from "../server/dist/db/database.js";
import { registerWalletRoutes } from "../server/dist/wallet.js";
import { runPeriodicRules, listDueOccurrences, monthlyEquivalentAmount } from "../server/dist/walletSchedule.js";

let vite;
let useLedgerStore;
let evaluateAmountExpression;
let calcChangeComparison;
let buildMonthlyNetWorthHistory;
let validateBackupFile;

before(async () => {
  vite = await createViteServer({
    mode: "mock",
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
  });
  ({ useLedgerStore } = await vite.ssrLoadModule("/src/store/ledger.ts"));
  ({ evaluateAmountExpression } = await vite.ssrLoadModule("/src/utils/mathExpression.ts"));
  ({ calcChangeComparison, buildMonthlyNetWorthHistory } = await vite.ssrLoadModule("/src/utils/financeAnalytics.ts"));
  ({ validateBackupFile } = await vite.ssrLoadModule("/src/store/walletBackup.ts"));
});

after(async () => vite?.close());

function setupCleanLedger() {
  const ledger = useLedgerStore(createPinia());
  ledger.transactions = [];
  ledger.periodicRules = [];
  ledger.templates = [];
  ledger.accounts = [
    { id: "acc-bank", name: "招商银行", remark: "", path: "#icon-zhaoshangyinhang", type: "储蓄卡", category: "资金账户", balance: 10000, currency: "CNY" },
    { id: "acc-fund", name: "朝朝宝", remark: "", path: "#acc-yuebao", type: "理财账户", category: "理财账户", balance: 5000, currency: "CNY" },
    { id: "acc-usd", name: "美元户", remark: "", path: "#acc-wallet", type: "储蓄卡", category: "资金账户", balance: 1000, currency: "USD" },
  ];
  ledger.debtAccounts = [
    { id: "debt-cmb", name: "招行信用卡", remark: "", path: "#acc-creditcard", category: "信用账户", type: "信用负债", creditLimit: 50000, balance: 2000, currency: "CNY" },
  ];
  ledger.updateExchangeRate("USD", 7.2);
  return ledger;
}

test("amount expression parser evaluates arithmetic safely and rejects invalid inputs", () => {
  assert.deepEqual(evaluateAmountExpression("38+12"), { valid: true, value: 50, hasOperator: true });
  assert.deepEqual(evaluateAmountExpression("180 / 3"), { valid: true, value: 60, hasOperator: true });
  assert.deepEqual(evaluateAmountExpression("(45+15)×2"), { valid: true, value: 120, hasOperator: true });
  assert.deepEqual(evaluateAmountExpression("100−25.5＋10÷2"), { valid: true, value: 79.5, hasOperator: true });
  assert.deepEqual(evaluateAmountExpression("99.5"), { valid: true, value: 99.5, hasOperator: false });
  assert.equal(evaluateAmountExpression("10/0").valid, false);
  assert.equal(evaluateAmountExpression("10-20").valid, false);
  assert.equal(evaluateAmountExpression("alert(1)").valid, false);
});

test("custom quick templates persist CRUD, reorder, and cascade account/book/category renames", () => {
  const ledger = setupCleanLedger();
  assert.ok(ledger.addTemplate({
    label: "每日咖啡", name: "美式咖啡", type: 0, category: "餐饮", subCategory: "咖啡茶饮",
    amount: 28, account: "招商银行", icon: "#icon-xiawucha", book: "默认账本", reimbursable: true,
  }));
  assert.ok(ledger.addTemplate({
    label: "定投转入", name: "朝朝宝定投", type: 2, category: "转账",
    amount: 1000, account: "招商银行", toAccount: "朝朝宝", icon: "#icon-zhuanzhang",
  }));
  assert.equal(ledger.templates.length, 2);

  assert.ok(ledger.moveTemplate(ledger.templates[1].id, -1));
  assert.equal(ledger.templates[0].label, "定投转入");

  assert.ok(ledger.updateAccountMeta("asset", "acc-bank", { name: "招行工资卡", currency: "CNY" }));
  assert.equal(ledger.templates[0].account, "招行工资卡");
  assert.equal(ledger.templates[1].account, "招行工资卡");

  assert.ok(ledger.deleteTemplate(ledger.templates[0].id));
  assert.equal(ledger.templates.length, 1);
});

test("reimbursement closed-loop marks expense, creates income in target account, and rolls back on delete", () => {
  const ledger = setupCleanLedger();
  assert.ok(ledger.addTransaction({
    name: "高铁出差票", category: "交通", subCategory: "机场高铁", account: "招行信用卡",
    amount: 600, currency: "CNY", originalAmount: 600, originalCurrency: "CNY",
    date: "2026-12-02", type: 0, icon: "#icon-chuzuche", remark: "出差垫付", reimbursable: true,
  }));
  const expense = ledger.transactions[0];
  assert.equal(ledger.debtAccounts[0].balance, 2600);
  assert.equal(ledger.pendingReimbursements.length, 1);
  assert.equal(ledger.pendingReimbursementTotal, 600);
  assert.equal(ledger.getReimbursementStatus(expense), "pending");

  // Partial reimbursement of 200 into bank account
  const count1 = ledger.recordReimbursement([expense.id], {
    accountName: "招商银行", date: "2026-12-05", remark: "第一批报销", customAmounts: { [expense.id]: 200 },
  });
  assert.equal(count1, 1);
  assert.equal(ledger.accounts[0].balance, 10200);
  assert.equal(ledger.getReimbursementStatus(expense), "partial");
  assert.equal(ledger.pendingReimbursementTotal, 400);

  // Settle remaining 400 into bank account
  const count2 = ledger.recordReimbursement([expense.id], {
    accountName: "招商银行", date: "2026-12-06", remark: "余款报销",
  });
  assert.equal(count2, 1);
  assert.equal(ledger.accounts[0].balance, 10600);
  assert.equal(ledger.getReimbursementStatus(expense), "completed");
  assert.equal(ledger.pendingReimbursements.length, 0);
  assert.equal(ledger.completedReimbursements.length, 1);

  // Deleting second reimbursement income rolls expense back to partial and restores bank balance
  const latestReimb = ledger.getLinkedReimbursements(expense.id)[0];
  assert.ok(ledger.deleteTransaction(latestReimb.id));
  assert.equal(ledger.accounts[0].balance, 10200);
  assert.equal(ledger.getReimbursementStatus(expense), "partial");
});

test("refund / partial cashback records income in chosen account and reduces credit debt when refunded to credit card", () => {
  const ledger = setupCleanLedger();
  assert.ok(ledger.addTransaction({
    name: "机械键盘", category: "购物", subCategory: "数码配件", account: "招行信用卡",
    amount: 500, currency: "CNY", originalAmount: 500, originalCurrency: "CNY",
    date: "2026-12-01", type: 0, icon: "#icon-gouwuche", remark: "网购",
  }));
  const expense = ledger.transactions[0];
  assert.equal(ledger.debtAccounts[0].balance, 2500);

  // Partial cashback 50 into bank account
  assert.ok(ledger.recordRefund(expense.id, { accountName: "招商银行", amount: 50, date: "2026-12-03", remark: "好评返现" }));
  assert.equal(ledger.accounts[0].balance, 10050);
  assert.equal(ledger.getRefundedAmount(expense), 50);

  // Remaining 450 refunded back to credit card -> reduces credit card debt
  assert.ok(ledger.recordRefund(expense.id, { accountName: "招行信用卡", amount: 450, date: "2026-12-04", remark: "退货退款" }));
  assert.equal(ledger.debtAccounts[0].balance, 2050);
  assert.equal(ledger.getRefundedAmount(expense), 500);
});

test("receivable & payable counterparty accounts preserve net worth across lending, deposits, borrowing, and repayment", () => {
  const ledger = setupCleanLedger();
  const initialNetWorth = ledger.netWorth;

  // Create receivable: 张三 (借出) & 自如租赁 (押金) with 0 opening balance
  assert.ok(ledger.createAccount({ group: "asset", category: "应收应付", type: "借出", name: "张三", currency: "CNY", balance: 0 }));
  assert.ok(ledger.createAccount({ group: "asset", category: "应收应付", type: "押金", name: "自如租赁", currency: "CNY", balance: 0 }));
  // Create payable: 李四 (借入) with 0 opening balance
  assert.ok(ledger.createAccount({ group: "debt", category: "应收应付", type: "借入", name: "李四", currency: "CNY", balance: 0 }));

  // Lend 1000 from bank -> 张三: assets & net worth stay identical
  assert.ok(ledger.addTransaction({
    name: "借给张三", category: "转账", account: "招商银行", toAccount: "张三",
    amount: 1000, currency: "CNY", originalAmount: 1000, originalCurrency: "CNY",
    date: "2026-12-02", type: 2, icon: "#icon-zhuanzhang", remark: "",
  }));
  assert.equal(ledger.accounts.find(a => a.name === "招商银行").balance, 9000);
  assert.equal(ledger.accounts.find(a => a.name === "张三").balance, 1000);
  assert.equal(ledger.totalReceivables, 1000);
  assert.equal(ledger.netWorth, initialNetWorth);

  // Borrow 3000 from 李四 (payable) -> bank: both assets and debts increase by 3000, net worth unchanged!
  assert.ok(ledger.addTransaction({
    name: "向李四借入", category: "转账", account: "李四", toAccount: "招商银行",
    amount: 3000, currency: "CNY", originalAmount: 3000, originalCurrency: "CNY",
    date: "2026-12-03", type: 2, icon: "#icon-zhuanzhang", remark: "",
  }));
  assert.equal(ledger.accounts.find(a => a.name === "招商银行").balance, 12000);
  assert.equal(ledger.debtAccounts.find(d => d.name === "李四").balance, 3000);
  assert.equal(ledger.payableDebt, 3000);
  assert.equal(ledger.creditCardDebt, 2000);
  assert.equal(ledger.creditDebt, 5000);
  assert.equal(ledger.netWorth, initialNetWorth);

  // Repay 3000 to 李四 from bank: both assets and debts decrease by 3000, net worth unchanged!
  assert.ok(ledger.addTransaction({
    name: "归还李四", category: "还款", account: "招商银行", debtAccount: "李四",
    amount: 3000, currency: "CNY", originalAmount: 3000, originalCurrency: "CNY",
    date: "2026-12-04", type: 3, icon: "#icon-duizhangdan", remark: "",
  }));
  assert.equal(ledger.debtAccounts.find(d => d.name === "李四").balance, 0);
  assert.equal(ledger.accounts.find(a => a.name === "招商银行").balance, 9000);
  assert.equal(ledger.netWorth, initialNetWorth);

  // Credit limit excludes payables and computes credit utilization properly
  assert.equal(ledger.totalCreditLimit, 50000);
  assert.equal(ledger.totalCreditAvailable, 48000);
  assert.equal(ledger.creditLimitUtilization, 4);
});

test("per-book budgets isolate monthly limits and carry over unused prior month budget when rollover enabled", () => {
  const ledger = setupCleanLedger();
  ledger.currentBook = "默认账本";
  ledger.monthlyBudget = 5000;
  ledger.budgetRollover = true;

  ledger.currentBook = "旅行基金";
  ledger.monthlyBudget = 2000;
  ledger.budgetRollover = false;

  ledger.currentBook = "默认账本";
  assert.equal(ledger.monthlyBudget, 5000);
  assert.equal(ledger.budgetRollover, true);

  // Add a 3200 expense in previous month of 默认账本 -> rollover for current month should be 1800
  const [y, m] = ledger.currentMonth.split("-").map(Number);
  const prevDate = new Date(Date.UTC(y, m - 2, 10)).toISOString().slice(0, 10);
  assert.ok(ledger.addTransaction({
    book: "默认账本", name: "上月开销", category: "餐饮", account: "招商银行",
    amount: 3200, currency: "CNY", originalAmount: 3200, originalCurrency: "CNY",
    date: prevDate, type: 0, icon: "#icon-canyin", remark: "",
  }));
  assert.equal(ledger.monthlyBudgetRollover, 1800);
  assert.equal(ledger.effectiveMonthlyBudget, 6800);
  assert.equal(ledger.getBudgetHistory("默认账本", 6).length, 6);

  // 旅行基金 stays isolated
  ledger.currentBook = "旅行基金";
  assert.equal(ledger.monthlyBudget, 2000);
  assert.equal(ledger.monthlyBudgetRollover, 0);
});

test("periodic schedule supports weekly, quarterly, yearly, and auto-post transfers without duplication", () => {
  const weekly = {
    id: "r-week", name: "周一定投", kind: "转账", category: "转账", account: "银行", toAccount: "理财",
    amount: 500, day: 1, frequency: "weekly", weekday: 1, active: true, iconSvg: "#icon-zhuanzhang",
    book: "默认账本", autoPost: true, startsOn: "2026-11-01",
  };
  const yearly = {
    id: "r-year", name: "年度会员", kind: "支出", category: "娱乐", account: "银行",
    amount: 240, day: 15, frequency: "yearly", monthOfYear: 11, active: true, iconSvg: "#icon-youxi",
    book: "默认账本", autoPost: true, startsOn: "2026-01-01",
  };
  const quarterly = {
    id: "r-q", name: "季度物业费", kind: "支出", category: "住房", account: "银行",
    amount: 900, day: 10, frequency: "quarterly", monthOfYear: 1, active: true, iconSvg: "#icon-chuang",
    book: "默认账本", autoPost: true, startsOn: "2026-01-01",
  };

  assert.equal(listDueOccurrences(weekly, "2026-11-01", "2026-11-23").length, 4); // Nov 2, 9, 16, 23
  assert.equal(listDueOccurrences(quarterly, "2026-01-01", "2026-12-31").length, 4);
  assert.equal(Math.round(monthlyEquivalentAmount(yearly)), 20);
  assert.equal(Math.round(monthlyEquivalentAmount(quarterly)), 300);

  const accounts = [
    { id: "a1", name: "银行", currency: "CNY", balance: 10000 },
    { id: "a2", name: "理财", currency: "CNY", balance: 1000 },
  ];
  const res1 = runPeriodicRules([weekly, yearly], [], accounts, "默认账本", "2026-11-23", []);
  assert.equal(res1.posted.length, 5); // 4 weekly transfers + 1 yearly expense
  assert.equal(res1.accounts.find(a => a.id === "a1").balance, 10000 - 2000 - 240);
  assert.equal(res1.accounts.find(a => a.id === "a2").balance, 1000 + 2000);

  // Re-running on same day must post zero duplicates
  const res2 = runPeriodicRules(res1.rules, res1.posted, res1.accounts, "默认账本", "2026-11-23", []);
  assert.equal(res2.posted.length, 0);
});

test("net worth history backward reconstruction and change comparison work accurately", () => {
  const cmpZero = calcChangeComparison(500, 0);
  assert.equal(cmpZero.hasBaseline, false);
  assert.equal(cmpZero.percent, null);

  const cmpUp = calcChangeComparison(1200, 1000);
  assert.equal(cmpUp.hasBaseline, true);
  assert.equal(cmpUp.percent, 20);

  const accounts = [
    { id: "a1", name: "银行", balance: 15000, currency: "CNY", isDebt: false },
    { id: "d1", name: "信用卡", balance: 2000, currency: "CNY", isDebt: true },
  ];
  // Suppose in Dec 2026 there was +5000 income into a1 and +1000 expense on d1
  const txs = [
    { date: "2026-12-05", type: 1, amount: 5000, currency: "CNY", account: "银行", balanceEffects: [{ accountId: "a1", cents: 500000 }] },
    { date: "2026-12-06", type: 0, amount: 1000, currency: "CNY", account: "信用卡", balanceEffects: [{ accountId: "d1", cents: 100000 }] },
  ];
  const curve = buildMonthlyNetWorthHistory(accounts, txs, ["2026-11", "2026-12"], "2026-12-07", "CNY", (v) => v);
  assert.equal(curve[0].totalAssets, 10000);
  assert.equal(curve[0].totalDebts, 1000);
  assert.equal(curve[0].netWorth, 9000);
  assert.equal(curve[1].totalAssets, 15000);
  assert.equal(curve[1].totalDebts, 2000);
  assert.equal(curve[1].netWorth, 13000);
});

test("backend Fastify + SQLite validates new resources and remains backward-compatible with legacy backups", async () => {
  const dir = mkdtempSync(join(tmpdir(), "hutao-test-"));
  const dbPath = join(dir, "test.sqlite");
  const app = Fastify({ logger: false, ajv: { customOptions: { removeAdditional: false, coerceTypes: false } } });
  const { sqlite } = openMigratedDatabase(dbPath);
  registerWalletRoutes(app, sqlite, () => undefined, dbPath);

  try {
    const initial = await app.inject({ method: "GET", url: "/api/v1/wallet" });
    assert.equal(initial.statusCode, 200);
    const { revision, resources } = initial.json();
    assert.deepEqual(resources.templates, []);

    // Patch accounts (with creditLimit + 应收应付), templates, per-book budgets, periodic transfer, and reimbursement pair
    const patch = await app.inject({
      method: "PATCH",
      url: "/api/v1/wallet",
      payload: {
        revision,
        changes: {
          accounts: {
            assets: [
              { id: "a1", name: "招行", remark: "", path: "#icon-zhaoshangyinhang", balance: 10000, currency: "CNY", category: "资金账户", type: "储蓄卡" },
              { id: "a2", name: "张三", remark: "借出", path: "#acc-person", balance: 500, currency: "CNY", category: "应收应付", type: "借出", dueDate: "2026-12-31" },
            ],
            debts: [
              { id: "d1", name: "招行卡", remark: "", path: "#acc-creditcard", balance: 1200, currency: "CNY", category: "信用账户", type: "信用负债", creditLimit: 30000 },
              { id: "d2", name: "李四", remark: "借入", path: "#acc-person", balance: 800, currency: "CNY", category: "应收应付", type: "借入" },
            ],
          },
          templates: [
            { id: "t1", label: "午餐", name: "工作日午餐", type: 0, category: "餐饮", amount: 35, account: "招行", icon: "#icon-canyin", book: "默认账本" },
          ],
          budgets: {
            monthly: 6000,
            categories: { 餐饮: 1500 },
            rollover: true,
            byBook: { 默认账本: { monthly: 6000, categories: { 餐饮: 1500 }, rollover: true } },
          },
          "periodic-rules": [
            { id: "p1", name: "周一定投", kind: "转账", category: "转账", account: "招行", toAccount: "张三", amount: 100, day: 1, frequency: "weekly", weekday: 1, active: true, iconSvg: "#icon-zhuanzhang", book: "默认账本", autoPost: false },
          ],
        },
        recordChanges: {
          upsert: [
            { id: "tx-exp", book: "默认账本", date: "2026-12-01", category: "交通", name: "差旅打车", remark: "", account: "招行", amount: 120, currency: "CNY", type: 0, icon: "#icon-chuzuche", reimbursable: true },
            { id: "tx-inc", book: "默认账本", date: "2026-12-03", category: "奖金", name: "报销 · 差旅打车", remark: "", account: "招行", amount: 120, currency: "CNY", type: 1, icon: "#icon-duizhangdan", reimbursementOf: "tx-exp", settledSourceAmount: 120 },
          ],
        },
      },
    });
    assert.equal(patch.statusCode, 200, patch.body);
    const rev2 = patch.json().revision;

    // Invalid payable with creditLimit must be rejected (422)
    const badPayable = await app.inject({
      method: "PATCH",
      url: "/api/v1/wallet",
      payload: {
        revision: rev2,
        changes: {
          accounts: {
            assets: [],
            debts: [
              { id: "d-bad", name: "王五", remark: "", path: "#acc-person", balance: 100, currency: "CNY", category: "应收应付", type: "借入", creditLimit: 5000 },
            ],
          },
        },
      },
    });
    assert.equal(badPayable.statusCode, 422);

    // Legacy v1 backup without `templates` field must validate and restore cleanly
    const legacyBackup = {
      version: 1,
      exportedAt: "2026-11-30T00:00:00.000Z",
      resources: {
        books: [{ id: "book-default", name: "默认账本", description: "", currency: "CNY" }],
        categories: {},
        tags: [],
        records: [],
        accounts: { assets: [], debts: [] },
        reminders: [],
        "periodic-rules": [],
        budgets: { monthly: 5000, categories: {} },
        settings: { currentBook: "默认账本", baseCurrency: "CNY", weekStart: "周一", billReminder: true, budgetReminder: true },
        "rate-overrides": {},
      },
    };
    assert.equal(validateBackupFile(legacyBackup), true);

    const restore = await app.inject({
      method: "POST",
      url: "/api/v1/wallet/restore",
      payload: { revision: rev2, version: 1, resources: legacyBackup.resources },
    });
    assert.equal(restore.statusCode, 200, restore.body);
    assert.deepEqual(restore.json().resources.templates, []);
  } finally {
    await app.close();
    sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
