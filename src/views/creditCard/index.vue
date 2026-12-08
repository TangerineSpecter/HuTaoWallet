<script setup lang="ts">
import AccountIcon from "@/components/wallet/AccountIcon.vue";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { Check, Down } from "@icon-park/vue-next";
import CreditBilling from "./CreditBilling.vue";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import { useLedgerStore, type AccountCategory, type CurrencyCode } from "@/store/ledger";

const ledger = useLedgerStore();

const categoryFilters: readonly ("全部" | AccountCategory)[] = [
  "全部",
  "资金账户",
  "信用账户",
  "充值账户",
  "理财账户",
  "应收应付",
];
const activeCategory = ref<(typeof categoryFilters)[number]>("全部");

function jumpToBilling() {
  const section = document.getElementById("credit-billing");
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ block: "start" });
}

const currencyError = ref("");
const openCurrencyId = ref<string | null>(null);
const rowRefs = new Map<string, HTMLElement>();

function setCurrencyWrapRef(id: string, el: unknown) {
  if (el instanceof HTMLElement) {
    rowRefs.set(id, el);
  } else {
    rowRefs.delete(id);
  }
}

function toggleRowCurrency(id: string) {
  openCurrencyId.value = openCurrencyId.value === id ? null : id;
}

function pickRowCurrency(kind: "asset" | "debt", id: string, code: CurrencyCode) {
  currencyError.value = ledger.getAccountCurrencyChangeError(id, code);
  if (!currencyError.value) ledger.updateAccountCurrency(kind, id, code);
  openCurrencyId.value = null;
}

const baseSymbol = computed(
  () => ledger.exchangeRates.find((r) => r.code === ledger.baseCurrency)?.symbol || ledger.baseCurrency
);

interface DisplayAccountItem {
  id: string;
  kind: "asset" | "debt";
  category: AccountCategory;
  name: string;
  remark: string;
  path: string;
  type: string;
  currency: CurrencyCode;
  balance: number;
  baseBalance: number;
  share: number;
  creditLimit?: number;
  dueDate?: string;
}

const allAccounts = computed<DisplayAccountItem[]>(() => [
  ...ledger.accounts.map((acc) => {
    const converted = ledger.convertAmount(acc.balance, acc.currency, ledger.baseCurrency);
    const baseBalance = Number.isFinite(converted) ? converted : 0;
    return {
      id: acc.id,
      kind: "asset" as const,
      category: acc.category,
      name: acc.name,
      remark: acc.remark,
      path: acc.path,
      type: acc.type,
      currency: acc.currency,
      balance: acc.balance,
      baseBalance,
      dueDate: acc.dueDate,
      share: ledger.totalAssets > 0 ? Math.round((baseBalance / ledger.totalAssets) * 100) : 0,
    };
  }),
  ...ledger.debtAccounts.map((debt) => {
    const converted = ledger.convertAmount(debt.balance, debt.currency, ledger.baseCurrency);
    return {
      id: debt.id,
      kind: "debt" as const,
      category: debt.category,
      name: debt.name,
      remark: debt.remark,
      path: debt.path,
      type: debt.type || (debt.category === "信用账户" ? "信用负债" : "借入"),
      currency: debt.currency,
      balance: debt.balance,
      baseBalance: Number.isFinite(converted) ? converted : 0,
      creditLimit: debt.creditLimit,
      dueDate: debt.dueDate,
      share: 0,
    };
  }),
]);

const calibrationId = ref("");
const actualBalance = ref<number | "">("");
const includeInCashFlow = ref(false);
const calibrationError = ref("");
const calibrationAccount = computed(() => allAccounts.value.find(account => account.id === calibrationId.value));
const calibrationDelta = computed(() => calibrationAccount.value && actualBalance.value !== ""
  ? (Math.round(Number(actualBalance.value) * 100) - Math.round(calibrationAccount.value.balance * 100)) / 100
  : NaN);
const canCalibrate = computed(() => ledger.walletReady && !ledger.savingWallet && !ledger.resettingWallet && !ledger.walletError);

function openCalibration(id: string) {
  calibrationId.value = id;
  actualBalance.value = "";
  includeInCashFlow.value = false;
  calibrationError.value = "";
}

function saveCalibration() {
  const account = calibrationAccount.value;
  if (!account || !canCalibrate.value) return;
  const includeInReports = account.kind === "asset" && includeInCashFlow.value;
  if (!ledger.calibrateBalance(account.id, Number(actualBalance.value), includeInReports)) {
    calibrationError.value = "无法保存校准，请检查实际余额、差额及可用汇率。";
    return;
  }
  calibrationId.value = "";
}

const groupMetaConfig: {
  key: AccountCategory;
  desc: string;
  toneClass: string;
  dotColor: string;
}[] = [
  {
    key: "资金账户",
    desc: "高流动性现金、储蓄卡与电子钱包",
    toneClass: "tone-cash",
    dotColor: "var(--ht-money-income)",
  },
  {
    key: "信用账户",
    desc: "信用卡、分期及信用授信待还负债",
    toneClass: "tone-credit",
    dotColor: "var(--ht-money-expense)",
  },
  {
    key: "充值账户",
    desc: "商超储值卡、交通出行卡与专项预充余额",
    toneClass: "tone-topup",
    dotColor: "var(--ht-money-transfer)",
  },
  {
    key: "理财账户",
    desc: "货币基金、活期理财与稳健配置资产",
    toneClass: "tone-invest",
    dotColor: "var(--ht-money-repay)",
  },
  {
    key: "应收应付",
    desc: "个人借出、租房押金、代垫应收及借入应付往来",
    toneClass: "tone-counterparty",
    dotColor: "var(--ht-accent)",
  },
];

const accountGroups = computed(() =>
  groupMetaConfig
    .filter((cfg) => activeCategory.value === "全部" || activeCategory.value === cfg.key)
    .map((cfg) => {
      const items = allAccounts.value.filter((acc) => acc.category === cfg.key);
      const subtotal = Number(
        items
          .reduce((sum, item) => sum + (item.kind === "debt" ? -item.baseBalance : item.baseBalance), 0)
          .toFixed(2)
      );
      return {
        ...cfg,
        items,
        subtotal,
      };
    })
);

const totalVisibleCount = computed(() =>
  accountGroups.value.reduce((sum, g) => sum + g.items.length, 0)
);

const assetRatio = computed(() => {
  const sum = ledger.totalAssets + ledger.creditDebt;
  return sum > 0 ? (ledger.totalAssets / sum) * 100 : 100;
});

const debtRatio = computed(() => Math.max(0, 100 - assetRatio.value));

const distribution = computed(() => {
  const total = ledger.totalAssets || 1;
  const calcCatSum = (cat: "资金账户" | "充值账户" | "理财账户" | "应收应付") =>
    ledger.accounts
      .filter((a) => a.category === cat)
      .reduce((sum, a) => {
        const converted = ledger.convertAmount(a.balance, a.currency, ledger.baseCurrency);
        return Number.isFinite(converted) ? sum + converted : sum;
      }, 0);

  const cashSum = calcCatSum("资金账户");
  const investSum = calcCatSum("理财账户");
  const topupSum = calcCatSum("充值账户");
  const recvSum = calcCatSum("应收应付");

  return [
    {
      name: "资金账户",
      balance: cashSum,
      share: (cashSum / total) * 100,
      color: "var(--ht-money-income)",
    },
    {
      name: "理财账户",
      balance: investSum,
      share: (investSum / total) * 100,
      color: "var(--ht-money-repay)",
    },
    {
      name: "充值账户",
      balance: topupSum,
      share: (topupSum / total) * 100,
      color: "var(--ht-money-transfer)",
    },
    ...(recvSum > 0 ? [{
      name: "应收往来（借出/押金）",
      balance: recvSum,
      share: (recvSum / total) * 100,
      color: "var(--ht-accent)",
    }] : []),
    ...(ledger.creditOverpayment > 0 ? [{
      name: "信用账户溢缴款", balance: ledger.creditOverpayment,
      share: (ledger.creditOverpayment / total) * 100, color: "var(--ht-money-income)",
    }] : []),
  ];
});

function splitAmount(value: number) {
  if (ledger.privacyMode) return { int: "****", dec: "" };
  const fixed = Math.abs(value).toFixed(2);
  const [rawInt, dec] = fixed.split(".");
  return { int: Number(rawInt).toLocaleString("zh-CN"), dec };
}

function creditUsedPercent(account: DisplayAccountItem) {
  if (!account.creditLimit || account.creditLimit <= 0) return 0;
  return Math.min(100, Number(((Math.max(0, account.balance) / account.creditLimit) * 100).toFixed(1)));
}

function openTransferFrom(accountName: string, amount?: number) {
  const defaultDest = ledger.accounts.find((a) => a.category === "资金账户" && a.name !== accountName)?.name;
  ledger.openRecordModal({
    type: 2,
    account: accountName,
    ...(defaultDest ? { toAccount: defaultDest } : {}),
    ...(amount && amount > 0 ? { amount } : {}),
  });
}

function openTopupTo(accountName: string) {
  const defaultSrc = ledger.accounts.find((a) => a.category === "资金账户" && a.name !== accountName)?.name;
  ledger.openRecordModal({
    type: 2,
    ...(defaultSrc ? { account: defaultSrc } : {}),
    toAccount: accountName,
  });
}

function openBorrowMore(accountName: string) {
  const defaultDest = ledger.accounts.find((a) => a.category === "资金账户")?.name;
  ledger.openRecordModal({
    type: 2,
    account: accountName,
    ...(defaultDest ? { toAccount: defaultDest } : {}),
  });
}

function openRepayFor(account: DisplayAccountItem) {
  ledger.openRecordModal({
    type: 3,
    debtAccount: account.name,
    currency: account.currency,
    amount: account.balance > 0 ? account.balance : undefined,
  });
}

function handleDocumentClick(event: MouseEvent) {
  if (!openCurrencyId.value) return;
  const target = event.target as Node;
  const wrap = rowRefs.get(openCurrencyId.value);
  if (wrap && !wrap.contains(target)) {
    openCurrencyId.value = null;
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && openCurrencyId.value) {
    openCurrencyId.value = null;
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
    title="账户"
    description="按资金账户、信用账户、充值账户、理财账户与应收应付分组管理，支持独立主货币与授信额度。"
    :scope="`${ledger.currentBook} · 主货币 ${ledger.baseCurrency}`"
  >
    <template #actions>
      <router-link :to="{ path: '/setting', query: { tab: 'accounts' } }" class="action-pill action-pill--neutral">
        账户设置
      </router-link>
      <router-link :to="{ path: '/records', query: { type: 'adjustment' } }" class="action-pill action-pill--neutral">
        校准记录
      </router-link>
      <button type="button" class="action-pill action-pill--neutral" @click="jumpToBilling">
        账单与分期
      </button>
      <button type="button" class="action-pill action-pill--transfer" @click="ledger.openRecordModal({ type: 2 })">
        账户转账
      </button>
      <button type="button" class="action-pill action-pill--repay" @click="ledger.openRecordModal({ type: 3 })">
        信用卡还款
      </button>
    </template>

    <p v-if="currencyError" class="wallet-dialog-error" role="alert">{{ currencyError }}</p>
    <!-- 资产概览主面板 -->
    <WalletPanel title="资产概览" :subtitle="`按设置汇率折合主货币 ${ledger.baseCurrency} 汇总`">
      <div class="net-hero">
        <div>
          <div class="net-hero__label">当前净资产</div>
          <div class="net-hero__val tnum">
            <span class="sym">{{ ledger.netWorth < 0 && !ledger.privacyMode ? "−" : "" }}{{ baseSymbol }}</span>
            <span class="int">{{ splitAmount(ledger.netWorth).int }}</span>
            <span v-if="splitAmount(ledger.netWorth).dec" class="dec">.{{ splitAmount(ledger.netWorth).dec }}</span>
          </div>
        </div>

        <div class="net-hero__ratio">
          <div class="ratio-meta tnum">
            <span><i class="dot dot--income" /> 资产 {{ assetRatio.toFixed(1) }}%</span>
            <span><i class="dot dot--expense" /> 负债 {{ debtRatio.toFixed(1) }}%</span>
          </div>
          <div class="ratio-bar" aria-hidden="true">
            <span class="ratio-bar__asset" :style="{ width: assetRatio + '%' }" />
            <span class="ratio-bar__debt" :style="{ width: debtRatio + '%' }" />
          </div>
        </div>
      </div>

      <dl class="ht-kpi-strip">
        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--income" />
            总资产
          </dt>
          <dd class="ht-kpi-val ht-kpi-val--income tnum">
            {{ ledger.formatCurrency(ledger.totalAssets, ledger.baseCurrency) }}
          </dd>
          <dd class="ht-kpi-sub tnum">
            含资金 / 理财 / 充值及应收 {{ ledger.formatCurrency(ledger.totalReceivables, ledger.baseCurrency) }}
          </dd>
        </div>

        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--expense" />
            总负债
          </dt>
          <dd class="ht-kpi-val ht-kpi-val--expense tnum">
            {{ ledger.formatCurrency(ledger.creditDebt, ledger.baseCurrency) }}
          </dd>
          <dd class="ht-kpi-sub tnum">
            信用待还 {{ ledger.formatCurrency(ledger.creditCardDebt, ledger.baseCurrency) }} · 应付 {{ ledger.formatCurrency(ledger.payableDebt, ledger.baseCurrency) }}
          </dd>
        </div>

        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--transfer" />
            {{ ledger.totalCreditLimit > 0 ? "授信可用额度" : "负债率" }}
          </dt>
          <dd class="ht-kpi-val tnum">
            {{ ledger.totalCreditLimit > 0 ? ledger.formatCurrency(ledger.totalCreditAvailable, ledger.baseCurrency) : `${debtRatio.toFixed(1)}%` }}
          </dd>
          <dd class="ht-kpi-sub tnum">
            <template v-if="ledger.totalCreditLimit > 0">
              总授信 {{ ledger.formatCurrency(ledger.totalCreditLimit, ledger.baseCurrency) }} · 已用 {{ ledger.creditLimitUtilization }}%
            </template>
            <template v-else>财务杠杆处于健康区间</template>
          </dd>
        </div>
      </dl>
    </WalletPanel>

    <!-- 四大分组账户明细与资产分布 -->
    <div class="wallet-grid">
      <WalletPanel title="我的账户" :subtitle="`共 ${totalVisibleCount} 个账户 · 分组清晰管理`">
        <template #actions>
          <div class="ht-seg" role="group" aria-label="按账户类别筛选">
            <button
              v-for="option in categoryFilters"
              :key="option"
              type="button"
              :class="{ 'is-active': activeCategory === option }"
              @click="activeCategory = option"
            >
              {{ option }}
            </button>
          </div>
        </template>

        <div class="group-stack">
          <section
            v-for="section in accountGroups"
            :key="section.key"
            class="acc-group-block"
            :aria-label="section.key"
          >
            <header class="acc-group-head">
              <div class="acc-group-head__left">
                <span class="acc-group-dot" :style="{ background: section.dotColor }" aria-hidden="true" />
                <h3 class="acc-group-title">{{ section.key }}</h3>
                <span class="acc-group-count tnum">{{ section.items.length }}</span>
                <span class="acc-group-desc">{{ section.desc }}</span>
              </div>
              <div class="acc-group-head__right">
                <span v-if="section.key === '信用账户' && ledger.totalCreditLimit > 0" class="acc-group-meta tnum">
                  总授信 {{ ledger.formatCurrency(ledger.totalCreditLimit, ledger.baseCurrency) }} · 可用 {{ ledger.formatCurrency(ledger.totalCreditAvailable, ledger.baseCurrency) }}
                </span>
                <span v-else-if="section.key === '应收应付'" class="acc-group-meta tnum">
                  应收 {{ ledger.formatCurrency(ledger.totalReceivables, ledger.baseCurrency) }} · 应付 {{ ledger.formatCurrency(ledger.payableDebt, ledger.baseCurrency) }}
                </span>
                <strong
                  class="acc-group-subtotal tnum"
                  :class="section.key === '应收应付' ? (section.subtotal >= 0 ? 'tone-cash' : 'tone-credit') : section.toneClass"
                >
                  {{ ledger.formatCurrency(section.subtotal, ledger.baseCurrency) }}
                </strong>
              </div>
            </header>

            <ul v-if="section.items.length" class="ht-list">
              <li v-for="account in section.items" :key="account.id" class="ht-row account-row">
                <div class="ht-row__identity">
                  <span
                    class="ht-icon-box"
                    :class="account.kind === 'debt' ? 'ht-icon-box--expense' : account.category === '应收应付' ? 'ht-icon-box--income' : ''"
                  >
                    <AccountIcon class="ht-svg" :icon="account.path" />
                  </span>
                  <div class="account-id-body">
                    <div class="ht-row__title">
                      {{ account.name }}
                      <span
                        class="type-chip"
                        :class="account.category === '应收应付' ? (account.kind === 'debt' ? 'type-chip--pay' : 'type-chip--recv') : ''"
                      >
                        <template v-if="account.category === '应收应付'">
                          {{ account.kind === "debt" ? "应付" : "应收" }} · {{ account.type }}
                        </template>
                        <template v-else>{{ account.type }}</template>
                      </span>
                      <!-- 直接切换账户主货币的定制清瓷下拉 -->
                      <span
                        class="acc-currency-wrap"
                        :ref="(el) => setCurrencyWrapRef(account.id, el)"
                      >
                        <button
                          type="button"
                          class="currency-chip tnum"
                          :class="{ 'is-open': openCurrencyId === account.id }"
                          :aria-expanded="openCurrencyId === account.id"
                          aria-haspopup="listbox"
                          :title="`设置${account.name}主货币`"
                          @click="toggleRowCurrency(account.id)"
                        >
                          <span>{{ account.currency }}</span>
                          <Down
                            theme="outline"
                            size="10"
                            :stroke-width="3.2"
                            class="currency-chip__chevron"
                            :class="{ 'is-rotated': openCurrencyId === account.id }"
                          />
                        </button>

                        <Transition name="picker-pop">
                          <div
                            v-if="openCurrencyId === account.id"
                            class="currency-popover"
                            role="listbox"
                            :aria-label="`选择${account.name}主货币`"
                          >
                            <button
                              v-for="rate in ledger.exchangeRates"
                              :key="rate.code"
                              type="button"
                              role="option"
                              class="currency-option"
                              :class="{ 'is-selected': account.currency === rate.code }"
                              :aria-selected="account.currency === rate.code"
                              @click="pickRowCurrency(account.kind, account.id, rate.code)"
                            >
                              <span class="currency-option__text tnum">
                                {{ rate.code }} · {{ rate.name }}
                              </span>
                              <Check
                                v-if="account.currency === rate.code"
                                theme="outline"
                                size="12"
                                :stroke-width="3.5"
                                class="currency-option__check"
                              />
                            </button>
                          </div>
                        </Transition>
                      </span>
                    </div>
                    <div class="ht-row__sub">
                      {{ account.remark }}
                      <span v-if="account.dueDate" class="tnum"> · 预计归还 {{ account.dueDate }}</span>
                    </div>
                    <!-- 信用卡授信额度进度条 -->
                    <div v-if="account.category === '信用账户' && account.creditLimit && account.creditLimit > 0" class="credit-limit-bar">
                      <div class="credit-limit-bar__meta tnum">
                        <span>授信 {{ ledger.formatCurrency(account.creditLimit, account.currency) }}</span>
                        <span>可用 {{ ledger.formatCurrency(Math.max(0, account.creditLimit - Math.max(0, account.balance)), account.currency) }}</span>
                        <span :class="{ 'is-high': creditUsedPercent(account) >= 80 }">已用 {{ creditUsedPercent(account) }}%</span>
                      </div>
                      <div class="credit-limit-bar__track" aria-hidden="true">
                        <span
                          class="credit-limit-bar__fill"
                          :class="{ 'is-high': creditUsedPercent(account) >= 80 }"
                          :style="{ width: creditUsedPercent(account) + '%' }"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div class="ht-row__right">
                  <div>
                    <div
                      class="account-balance tnum"
                      :class="
                        account.category === '应收应付'
                          ? (account.kind === 'debt' ? 'tone-credit' : 'tone-cash')
                          : account.kind === 'debt' && account.balance < 0
                            ? 'tone-cash'
                            : section.toneClass
                      "
                    >
                      {{ ledger.formatCurrency(account.kind === "debt" ? 0 - account.balance : account.balance, account.currency) }}
                    </div>
                    <div class="ht-row__sub tnum account-sub-right">
                      <template v-if="account.currency !== ledger.baseCurrency">
                        ≈ {{ ledger.formatCurrency(account.kind === "debt" ? 0 - account.baseBalance : account.baseBalance, ledger.baseCurrency) }}
                      </template>
                      <template v-if="account.category === '应收应付'">
                        {{ account.kind === "debt" ? (account.balance > 0 ? "我欠对方" : "已结清") : (account.balance > 0 ? "对方欠我" : "已收回") }}
                      </template>
                      <template v-else-if="account.kind === 'debt'">
                        {{ account.balance > 0 ? "待还欠款" : account.balance < 0 ? "溢缴款" : "无欠款" }}
                      </template>
                      <template v-else-if="account.currency === ledger.baseCurrency">
                        占总资产 {{ account.share }}%
                      </template>
                    </div>
                  </div>

                  <div class="account-actions">
                    <button
                      type="button"
                      class="row-action row-action--neutral"
                      :aria-label="`${account.name} 余额校准`"
                      @click="openCalibration(account.id)"
                    >
                      余额校准
                    </button>
                    <button
                      v-if="account.category === '信用账户'"
                      type="button"
                      class="row-action row-action--expense"
                      @click="openRepayFor(account)"
                    >
                      {{ account.balance > 0 ? "去还款" : "记还款" }}
                    </button>
                    <template v-else-if="account.category === '应收应付' && account.kind === 'asset'">
                      <button
                        v-if="account.balance > 0"
                        type="button"
                        class="row-action row-action--income"
                        @click="openTransferFrom(account.name, account.balance)"
                      >
                        收回
                      </button>
                      <button
                        type="button"
                        class="row-action row-action--transfer"
                        @click="openTopupTo(account.name)"
                      >
                        {{ account.type === "押金" ? "追加押金" : "借出" }}
                      </button>
                    </template>
                    <template v-else-if="account.category === '应收应付' && account.kind === 'debt'">
                      <button
                        type="button"
                        class="row-action row-action--expense"
                        @click="openRepayFor(account)"
                      >
                        {{ account.balance > 0 ? "归还" : "记归还" }}
                      </button>
                      <button
                        type="button"
                        class="row-action row-action--transfer"
                        @click="openBorrowMore(account.name)"
                      >
                        借入
                      </button>
                    </template>
                    <button
                      v-else-if="account.category === '充值账户'"
                      type="button"
                      class="row-action row-action--transfer"
                      @click="openTopupTo(account.name)"
                    >
                      充值
                    </button>
                    <button
                      v-else
                      type="button"
                      class="row-action row-action--transfer"
                      @click="openTransferFrom(account.name)"
                    >
                      转账
                    </button>
                  </div>
                </div>
              </li>
            </ul>
            <div v-else class="group-empty">暂无{{ section.key }}</div>
          </section>
        </div>
      </WalletPanel>

      <WalletPanel title="资产结构" :subtitle="`折合 ${ledger.baseCurrency} · 各类资产占比`">
        <div class="dist-bar" aria-hidden="true">
          <span
            v-for="item in distribution"
            :key="item.name"
            :style="{ width: item.share + '%', background: item.color }"
          />
        </div>

        <ul class="ht-list">
          <li v-for="item in distribution" :key="item.name" class="ht-row">
            <div class="ht-row__identity">
              <span class="dist-dot" :style="{ background: item.color }" aria-hidden="true" />
              <div>
                <div class="ht-row__title">{{ item.name }}</div>
                <div class="ht-row__sub tnum">占比 {{ item.share.toFixed(1) }}%</div>
              </div>
            </div>
            <strong
              class="account-balance tnum"
              :class="item.name === '资金账户' ? 'tone-cash' : ''"
            >
              {{ ledger.formatCurrency(item.balance, ledger.baseCurrency) }}
            </strong>
          </li>
        </ul>

        <div class="dist-note">
          资金账户金额以绿色（<code>#6CDFB7</code>）标识可用现金流，信用账户以红色（<code>#E8807B</code>）提示待还授信负债，充值与理财账户独立分隔展示。
        </div>
      </WalletPanel>
    </div>
    <CreditBilling />
    <WalletDialog v-if="calibrationAccount" title="余额校准" @dismiss="calibrationId = ''">
      <form @submit.prevent="saveCalibration">
        <p class="wallet-dialog-note">{{ calibrationAccount.name }} · {{ ledger.today }}</p>
        <label class="wallet-field calibration-input">
          {{ calibrationAccount.kind === "debt" ? "实际信用余额（欠款填正数，溢缴款填负数）" : "实际余额" }}（{{ calibrationAccount.currency }}）
          <input
            v-model="actualBalance"
            class="tnum"
            type="number"
            inputmode="decimal"
            step="0.01"
            :min="-1e12"
            :max="1e12"
            required
            autofocus
          />
        </label>
        <dl class="calibration-summary">
          <div>
            <dt>账面余额</dt>
            <dd class="tnum">{{ ledger.formatCurrency(calibrationAccount.balance, calibrationAccount.currency) }}</dd>
          </div>
          <div>
            <dt>调整差额</dt>
            <dd class="tnum" aria-live="polite">{{ calibrationDelta > 0 ? "+" : "" }}{{ ledger.formatCurrency(calibrationDelta, calibrationAccount.currency) }}</dd>
          </div>
        </dl>
        <label v-if="calibrationAccount.kind === 'asset'" class="calibration-option">
          <input v-model="includeInCashFlow" type="checkbox" />
          写入收支明细
        </label>
        <p class="wallet-dialog-note">
          <template v-if="calibrationAccount.kind === 'debt'">
            信用账户校准只修正欠款，不计入收支统计。删除校准记录可撤回差额。
          </template>
          <template v-else>
            {{ includeInCashFlow ? "差额计入当天收支，可稍后编辑分类和标签。" : "差额只记入校准记录。" }}删除记录可撤回差额。
          </template>
        </p>
        <p v-if="calibrationError" class="wallet-dialog-error" role="alert">{{ calibrationError }}</p>
        <div class="wallet-dialog-actions">
          <button type="button" class="ht-btn" @click="calibrationId = ''">取消</button>
          <button type="submit" class="ht-btn wallet-primary" :disabled="!canCalibrate || !calibrationDelta">保存校准</button>
        </div>
      </form>
    </WalletDialog>
  </WalletPage>
</template>

<style scoped lang="scss">
.action-pill {
  height: 30px;
  padding: 0 12px;
  border-radius: var(--ht-radius-pill);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  display: inline-flex;
  align-items: center;
  text-decoration: none;
  transition: opacity 0.15s ease, border-color 0.15s ease;

  &:hover {
    opacity: 0.86;
  }

  &--neutral {
    background: var(--ht-surface);
    border-color: var(--ht-line);
    color: var(--ht-ink-secondary);
  }

  &--transfer {
    background: var(--ht-money-transfer-bg);
    color: var(--ht-money-transfer);
  }

  &--repay {
    background: var(--ht-money-repay-bg);
    color: var(--ht-money-repay);
  }
}

.net-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
}

.net-hero__label {
  font-size: 13px;
  color: var(--ht-ink-secondary);
  margin-bottom: 6px;
}

.net-hero__val {
  display: flex;
  align-items: baseline;
  line-height: 1;
  letter-spacing: -0.03em;

  .sym {
    font-size: 20px;
    font-weight: 600;
    color: var(--ht-ink-muted);
    margin-right: 4px;
  }

  .int {
    font-size: clamp(30px, 3vw, 40px);
    font-weight: 700;
    color: var(--ht-ink);
  }

  .dec {
    font-size: 20px;
    font-weight: 600;
    color: var(--ht-ink-muted);
  }
}

.net-hero__ratio {
  min-width: 220px;
  max-width: 300px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-bottom: 4px;
}

.ratio-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--ht-ink-secondary);

  span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;

  &--income { background: var(--ht-money-income); }
  &--expense { background: var(--ht-money-expense); }
}

.ratio-bar {
  height: 6px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  display: flex;
  gap: 2px;
  overflow: hidden;

  &__asset {
    background: var(--ht-money-income);
    border-radius: var(--ht-radius-pill);
  }

  &__debt {
    background: var(--ht-money-expense);
    border-radius: var(--ht-radius-pill);
  }
}

/* ── 四类账户分隔展示区块 ── */
.group-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.acc-group-block {
  padding: 14px 16px 10px;
  border-radius: 15px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  display: flex;
  flex-direction: column;
  gap: 8px;

  .ht-row {
    background: var(--ht-surface);
    padding: 11px 12px;
    border-radius: 11px;
    border: 1px solid rgba(20, 21, 24, 0.045);
  }

  .ht-list {
    gap: 7px;

    > li + li {
      border-top: 0;
    }
  }
}

.acc-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 2px 2px 6px;
}

.acc-group-head__left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}

.acc-group-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;
}

.acc-group-title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ht-ink);
}

.acc-group-count {
  padding: 1px 7px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  font-size: 11px;
  font-weight: 600;
  color: var(--ht-ink-secondary);
}

.acc-group-desc {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.acc-group-subtotal {
  font-size: 14px;
  font-weight: 700;
}

.group-empty {
  padding: 12px 4px;
  font-size: 12.5px;
  color: var(--ht-ink-muted);
}

/* 语义数值色彩：资金账户绿色，信用账户红色 */
.tone-cash {
  color: var(--ht-money-income);
}

.tone-credit {
  color: var(--ht-money-expense);
}

.tone-topup {
  color: var(--ht-money-transfer);
}

.tone-invest {
  color: var(--ht-money-repay);
}

.type-chip {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 11px;
  font-weight: 500;
}

.acc-currency-wrap {
  position: relative;
  display: inline-flex;
  margin-left: 6px;
  vertical-align: middle;
}

.currency-chip {
  height: 20px;
  padding: 0 6px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 10.5px;
  font-weight: 650;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  cursor: pointer;
  transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;

  &:hover {
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
  }

  &.is-open {
    border-color: var(--ht-accent-border);
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
  }
}

.currency-chip__chevron {
  display: inline-flex;
  transition: transform 0.16s ease;

  &.is-rotated {
    transform: rotate(180deg);
  }
}

.currency-popover {
  position: absolute;
  left: 0;
  top: calc(100% + 5px);
  width: 146px;
  padding: 5px;
  border-radius: 12px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  box-shadow: var(--ht-shadow-float);
  z-index: 30;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.currency-option {
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  cursor: pointer;
  text-align: left;
  transition: background 0.12s ease;

  &:hover {
    background: var(--ht-surface-subtle);
  }

  &.is-selected {
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
    font-weight: 650;
  }
}

.currency-option__text {
  font-size: 11.5px;
  color: inherit;
}

.currency-option__check {
  color: var(--ht-accent);
  display: inline-flex;
}

.account-balance {
  font-size: 15.5px;
  font-weight: 700;
  text-align: right;
}

.account-sub-right {
  text-align: right;
}

.row-action {
  height: 27px;
  padding: 0 10px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease;

  &--neutral:hover {
    background: var(--ht-surface-hover);
  }

  &--transfer {
    color: var(--ht-money-transfer);

    &:hover {
      background: var(--ht-money-transfer-bg);
      border-color: transparent;
    }
  }

  &--expense {
    color: var(--ht-money-expense);

    &:hover {
      background: var(--ht-money-expense-bg);
      border-color: transparent;
    }
  }
}

.account-actions {
  display: grid;
  justify-items: end;
  gap: 4px;

  .row-action {
    white-space: nowrap;
  }
}

.calibration-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
  padding: 10px 0;
  border-block: 1px solid var(--ht-line);
  font-size: 13px;

  dt { color: var(--ht-ink-secondary); }
  dd { margin: 4px 0 0; overflow-wrap: anywhere; }
}

.calibration-input input:focus-visible {
  outline: 2px solid var(--ht-ink);
  outline-offset: 1px;
}

.calibration-option {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  font-size: 13px;

  input { accent-color: var(--ht-ink); }
}

.dist-bar {
  display: flex;
  gap: 3px;
  height: 8px;
  border-radius: var(--ht-radius-pill);
  overflow: hidden;
  background: var(--ht-surface-subtle);
}

.dist-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex: none;
}

.dist-note {
  margin-top: auto;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--ht-surface-subtle);
  font-size: 12.5px;
  color: var(--ht-ink-secondary);
  line-height: 1.55;

  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11.5px;
  }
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

.acc-group-head__right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.acc-group-meta {
  font-size: 12px;
  color: var(--ht-ink-secondary);
}

.account-id-body {
  min-width: 0;
  flex: 1;
}

.credit-limit-bar {
  margin-top: 6px;
  display: grid;
  gap: 4px;
  max-width: 340px;
}

.credit-limit-bar__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 11.5px;
  color: var(--ht-ink-secondary);

  .is-high {
    color: var(--ht-accent);
    font-weight: 600;
  }
}

.credit-limit-bar__track {
  height: 5px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  overflow: hidden;
}

.credit-limit-bar__fill {
  display: block;
  height: 100%;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-money-repay);
  transition: width 0.25s ease;

  &.is-high {
    background: var(--ht-accent);
  }
}

.type-chip--recv {
  background: var(--ht-money-income-bg) !important;
  color: var(--ht-money-income-ink) !important;
  border-color: rgba(108, 223, 183, 0.45) !important;
}

.type-chip--pay {
  background: var(--ht-money-expense-bg) !important;
  color: var(--ht-money-expense) !important;
  border-color: rgba(232, 128, 123, 0.45) !important;
}

.row-action--income {
  border-color: rgba(108, 223, 183, 0.55);
  background: var(--ht-money-income-bg);
  color: var(--ht-money-income-ink);
}
</style>
