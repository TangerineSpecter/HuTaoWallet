import assert from "node:assert/strict";
import { createServer as createHttpServer } from "node:http";
import { after, before, test } from "node:test";
import { createPinia } from "pinia";
import { createServer as createViteServer } from "vite";

let vite;
let useLedgerStore;
before(async () => {
  vite = await createViteServer({
    mode: "mock",
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
  });
  ({ useLedgerStore } = await vite.ssrLoadModule("/src/store/ledger.ts"));
});
after(async () => vite?.close());

function setupLedger() {
  const ledger = useLedgerStore(createPinia());
  const account = (name, currency, balance = 100) => ({
    id: name, name, currency, balance, remark: "", path: "#icon-duizhangdan",
    category: "资金账户", type: "储蓄卡",
  });
  ledger.transactions = [];
  ledger.accounts = [
    account("人民币", "CNY"), account("港元", "HKD"), account("美元", "USD"),
    account("欧元", "EUR"), account("英镑", "GBP"),
  ];
  ledger.debtAccounts = [{ ...account("港元卡", "HKD", 30), category: "信用账户" }];
  for (const [currency, rate] of Object.entries({ HKD: 0.9, USD: 8, EUR: 10, GBP: 20 })) {
    assert.ok(ledger.updateExchangeRate(currency, rate));
  }
  return ledger;
}

function record(ledger, changes) {
  return {
    name: "测试流水", account: "人民币", amount: 100, currency: "CNY",
    originalAmount: 100, originalCurrency: "CNY", date: ledger.today,
    type: 0, category: "未分类", icon: "#icon-duizhangdan", remark: "",
    ...changes,
  };
}

const balance = (ledger, name) =>
  [...ledger.accounts, ...ledger.debtAccounts].find(account => account.name === name).balance;

test("expense and income edits replace the original effects; a market rate change never alters the reversal", () => {
  const ledger = setupLedger();
  const expense = record(ledger, { originalCurrency: "HKD", amount: 90, exchangeRate: 0.9 });
  assert.ok(ledger.addTransaction(expense));
  const [{ id }] = ledger.transactions;
  assert.equal(balance(ledger, "人民币"), 10);

  assert.ok(ledger.updateExchangeRate("HKD", 0.95));
  assert.ok(ledger.addTransaction({ ...expense, amount: 92.5, exchangeRate: 0.925 }, id));
  assert.equal(balance(ledger, "人民币"), 7.5);

  assert.ok(ledger.addTransaction({ ...expense, type: 1, account: "港元", originalCurrency: "USD", amount: 80, originalAmount: 10, exchangeRate: 8 }, id));
  assert.equal(balance(ledger, "人民币"), 100);
  assert.equal(balance(ledger, "港元"), 184.21);

  assert.ok(ledger.updateExchangeRate("HKD", 1));
  assert.ok(ledger.deleteTransaction(id));
  assert.equal(balance(ledger, "港元"), 100);
});

test("transfer edits retain the booked quote on the unchanged leg and reverse both sides", () => {
  const ledger = setupLedger();
  const transfer = record(ledger, {
    type: 2, account: "欧元", toAccount: "美元",
    originalCurrency: "HKD", amount: 90, exchangeRate: 0.9,
  });
  assert.ok(ledger.addTransaction(transfer));
  const [{ id }] = ledger.transactions;
  assert.equal(balance(ledger, "欧元"), 91);
  assert.equal(balance(ledger, "美元"), 111.25);

  assert.ok(ledger.updateExchangeRate("EUR", 15));
  assert.ok(ledger.updateExchangeRate("USD", 9));
  assert.ok(ledger.addTransaction({ ...transfer, toAccount: "英镑" }, id));
  assert.deepEqual(["欧元", "美元", "英镑"].map(name => balance(ledger, name)), [91, 100, 104.5]);

  assert.ok(ledger.updateExchangeRate("GBP", 25));
  assert.ok(ledger.addTransaction({ ...transfer, toAccount: "英镑", amount: 95, exchangeRate: 0.95 }, id));
  assert.deepEqual(["欧元", "美元", "英镑"].map(name => balance(ledger, name)), [90.5, 100, 104.75]);

  assert.ok(ledger.addTransaction({
    ...transfer, toAccount: "英镑", amount: 160, originalAmount: 20, originalCurrency: "USD", exchangeRate: 8,
  }, id));
  assert.deepEqual(["欧元", "美元", "英镑"].map(name => balance(ledger, name)), [89.33, 100, 106.4]);

  assert.ok(ledger.deleteTransaction(id));
  assert.deepEqual(["欧元", "美元", "英镑"].map(name => balance(ledger, name)), [100, 100, 100]);
});

test("repayment records both currencies and an overpayment remains an asset until spent or reversed", () => {
  const ledger = setupLedger();
  const cash = balance(ledger, "人民币");
  const netWorth = ledger.netWorth;
  const payment = record(ledger, {
    type: 3, debtAccount: "港元卡", amount: 45, originalAmount: 50, originalCurrency: "HKD", exchangeRate: 0.9,
  });
  assert.ok(ledger.addTransaction(payment));
  const [{ id }] = ledger.transactions;
  assert.equal(balance(ledger, "人民币"), cash - 45);
  assert.equal(balance(ledger, "港元卡"), -20);
  assert.equal(ledger.creditDebt, 0);
  assert.equal(ledger.creditOverpayment, 18);
  assert.equal(ledger.netWorth, netWorth);

  const charge = record(ledger, { account: "港元卡", amount: 4.5, originalAmount: 5, originalCurrency: "HKD", exchangeRate: 0.9 });
  assert.ok(ledger.addTransaction(charge));
  assert.equal(balance(ledger, "港元卡"), -15);
  assert.ok(ledger.addTransaction({ ...payment, amount: 18, originalAmount: 18, originalCurrency: "CNY", exchangeRate: undefined }, id));
  assert.equal(balance(ledger, "人民币"), cash - 18);
  assert.equal(balance(ledger, "港元卡"), 15);

  assert.ok(ledger.updateExchangeRate("HKD", 1.05));
  assert.ok(ledger.deleteTransaction(id));
  assert.equal(balance(ledger, "人民币"), cash);
  assert.equal(balance(ledger, "港元卡"), 35);
});

test("an older capped repayment reverses the saved deltas, even after a metadata edit", () => {
  const ledger = setupLedger();
  ledger.accounts[0].balance = 55;
  ledger.debtAccounts[0].balance = 0;
  const payment = record(ledger, {
    id: "old-payment", type: 3, debtAccount: "港元卡", amount: 45,
    originalAmount: 50, originalCurrency: "HKD", repaymentRequestedCents: 5_000,
    balanceEffects: [{ accountId: "人民币", cents: -4_500 }, { accountId: "港元卡", cents: -3_000 }],
  });
  ledger.transactions = [payment];
  assert.ok(ledger.updateExchangeRate("HKD", 0.95));
  assert.ok(ledger.addTransaction({ ...payment, remark: "核对完成" }, payment.id));
  assert.equal(balance(ledger, "港元卡"), 0);
  assert.ok(ledger.deleteTransaction(payment.id));
  assert.equal(balance(ledger, "人民币"), 100);
  assert.equal(balance(ledger, "港元卡"), 30);
});

test("protects booked account currency, rounds a half cent, and rejects a one-sided zero transfer", () => {
  const ledger = setupLedger();
  assert.ok(ledger.updateAccountCurrency("asset", "欧元", "HKD"));
  const income = record(ledger, { type: 1, originalCurrency: "HKD", originalAmount: 1, amount: 1.005, exchangeRate: 1.005 });
  assert.ok(ledger.addTransaction(income));
  assert.equal(balance(ledger, "人民币"), 101.01);
  assert.equal(ledger.reportAmount(ledger.transactions[0]), 1.01);
  assert.equal(ledger.updateAccountCurrency("asset", "人民币", "USD"), false);
  assert.equal(ledger.accounts[0].currency, "CNY");

  const transfer = record(ledger, {
    type: 2, toAccount: "英镑", originalAmount: 0.01, amount: 0.01,
  });
  assert.equal(ledger.addTransaction(transfer), false);
  assert.equal(balance(ledger, "人民币"), 101.01);
  assert.equal(balance(ledger, "英镑"), 100);
  assert.equal(ledger.transactions.length, 1);
});

test("direct cross-currency transfer settles from the manually entered pair with no market quotes", () => {
  const ledger = setupLedger();
  ledger.accounts[2].currency = "CHF";
  ledger.accounts[3].currency = "CAD";
  assert.ok(Number.isNaN(ledger.convertAmount(1, "CHF", "CAD")));
  const transfer = record(ledger, {
    type: 2, account: "美元", toAccount: "欧元", amount: 0.35, currency: "CHF",
    originalAmount: undefined, originalCurrency: undefined,
    transferExchange: { fromCurrency: "CHF", toCurrency: "CAD", rate: 0.1, settlementUnit: "currency" },
  });
  assert.ok(ledger.addTransaction(transfer));
  const [saved] = ledger.transactions;
  assert.deepEqual(saved.transferExchange, transfer.transferExchange);
  assert.equal(ledger.transferReceivedAmount(saved), 0.04);
  assert.equal(balance(ledger, "美元"), 99.65);
  assert.equal(balance(ledger, "欧元"), 100.04);

  assert.ok(ledger.addTransaction({ ...transfer, transferExchange: { ...transfer.transferExchange, rate: 2 } }, saved.id));
  assert.equal(balance(ledger, "美元"), 99.65);
  assert.equal(balance(ledger, "欧元"), 100.70);
  assert.ok(ledger.deleteTransaction(saved.id));
  assert.equal(balance(ledger, "美元"), 100);
  assert.equal(balance(ledger, "欧元"), 100);
});

test("JPY transfers round to whole yen and preserve previously booked fractional records", () => {
  const ledger = setupLedger();
  assert.ok(ledger.updateAccountCurrency("asset", "欧元", "JPY"));
  const transfer = record(ledger, {
    type: 2, toAccount: "欧元", amount: 0.01, originalAmount: undefined, originalCurrency: undefined,
    transferExchange: { fromCurrency: "CNY", toCurrency: "JPY", rate: 20, settlementUnit: "currency" },
  });
  assert.equal(ledger.addTransaction(transfer), false);
  assert.equal(balance(ledger, "人民币"), 100);
  assert.equal(balance(ledger, "欧元"), 100);
  assert.ok(ledger.addTransaction({ ...transfer, amount: 0.03 }));
  assert.equal(ledger.transferReceivedAmount(ledger.transactions[0]), 1);
  assert.equal(balance(ledger, "欧元"), 101);

  const oldTransfer = { ...transfer, transferExchange: { fromCurrency: "CNY", toCurrency: "JPY", rate: 20 } };
  assert.ok(ledger.addTransaction(oldTransfer));
  const [old] = ledger.transactions;
  assert.equal(ledger.transferReceivedAmount(old), 0.2);
  assert.equal(balance(ledger, "欧元"), 101.2);
  assert.ok(ledger.addTransaction({ ...old, remark: "补充备注" }, old.id));
  assert.ok(ledger.deleteTransaction(old.id));
  assert.equal(balance(ledger, "欧元"), 101);
});
