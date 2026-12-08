<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import WalletChoice from "@/components/wallet/WalletChoice.vue";
import WalletDateField from "@/components/wallet/WalletDateField.vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import { useLedgerStore } from "@/store/ledger";
import { installmentSchedule, lastMonthlyDate, nextMonthlyDate, statementProgress, type CreditInstallment, type CreditStatement } from "@/utils/creditBilling";

const ledger = useLedgerStore();
const selected = ref("");
const creditCards = computed(() => ledger.creditCardAccounts);
const account = computed(() => creditCards.value.find(item => item.id === selected.value) ?? creditCards.value[0]);
const statementHistory = computed(() => [...(account.value?.billing?.statements ?? [])]
  .filter(item => item.closedOn <= ledger.today).sort((a, b) => b.closedOn.localeCompare(a.closedOn)));
const latest = computed(() => statementHistory.value[0]);
const progress = computed(() => latest.value && account.value ? statementProgress(latest.value, account.value, ledger.transactions, ledger.today) : undefined);
const nextClosing = computed(() => account.value?.billing ? nextMonthlyDate(ledger.today, account.value.billing.closingDay) : "");
const nextDue = computed(() => nextClosing.value && account.value?.repayDay ? nextMonthlyDate(nextClosing.value, account.value.repayDay) : "");
const planRows = computed(() => (account.value?.billing?.installments ?? []).map(plan => ({ plan, rows: installmentSchedule(plan) })));
const mode = ref<"cycle" | "statement" | "plan" | null>(null);
const error = ref("");
const form = reactive({ closingDay: "", repayDay: "", name: "", amount: "", fee: "", months: "", close: "", due: "" });
const editing = ref<string>();
const removing = ref<{ kind: "statement" | "plan"; key: string }>();

function openCycle() {
  if (!account.value) return;
  error.value = "";
  form.closingDay = String(account.value.billing?.closingDay ?? "");
  form.repayDay = String(account.value.repayDay ?? "");
  mode.value = "cycle";
}

function openStatement(statement?: CreditStatement) {
  if (!account.value?.billing) return;
  error.value = "";
  editing.value = statement?.closedOn;
  form.close = statement?.closedOn ?? lastMonthlyDate(ledger.today, account.value.billing.closingDay);
  form.due = statement?.dueOn ?? (account.value.repayDay ? nextMonthlyDate(form.close, account.value.repayDay) : "");
  form.amount = statement ? String(statement.amountCents / 100) : "";
  mode.value = "statement";
}

function setClose(date: string) {
  form.close = date;
  if (date && account.value?.repayDay && !editing.value) form.due = nextMonthlyDate(date, account.value.repayDay);
}

function openPlan(plan?: CreditInstallment) {
  error.value = "";
  editing.value = plan?.id;
  form.name = plan?.name ?? "";
  form.amount = plan ? String(plan.principalCents / 100) : "";
  form.fee = plan ? String(plan.feeCents / 100) : "0";
  form.months = plan ? String(plan.months) : "";
  form.due = plan?.firstDueOn ?? nextDue.value;
  mode.value = "plan";
}

function toCents(value: string) {
  return /^\d+(?:\.\d{1,2})?$/.test(value) && Number(value) <= 1e12 ? Math.round(Number(value) * 100) : NaN;
}

function save() {
  const card = account.value;
  if (!card || !mode.value) return;
  if (mode.value === "cycle") {
    const closingDay = Number(form.closingDay);
    const repayDay = Number(form.repayDay);
    if (![closingDay, repayDay].every(day => Number.isInteger(day) && day >= 1 && day <= 31)) {
      error.value = "账单日和还款日必须在 1 至 31 日之间。";
      return;
    }
    card.billing = { closingDay, statements: card.billing?.statements ?? [], installments: card.billing?.installments ?? [] };
    if (card.repayDay !== repayDay) card.repayTrackedOn = ledger.today;
    card.repayDay = repayDay;
  } else {
    const billing = card.billing;
    if (!billing) return;
    const amount = toCents(form.amount);
    if (mode.value === "statement") {
      if (!Number.isFinite(amount) || !form.close || form.close > ledger.today || !form.due || form.due <= form.close) {
        error.value = "请填写应还金额，选择已出账的日期和晚于账单日的还款日期。";
        return;
      }
      const statements = billing.statements.filter(item => item.closedOn !== editing.value);
      if (statements.some(item => item.closedOn === form.close)) {
        error.value = "这个出账日期已录入，请编辑现有账单。";
        return;
      }
      billing.statements = [...statements, { closedOn: form.close, dueOn: form.due, amountCents: amount }];
    } else {
      const months = Number(form.months);
      const fee = toCents(form.fee || "0");
      if (!form.name.trim() || !form.due || !Number.isFinite(amount) || amount <= 0 ||
        !Number.isFinite(fee) || !Number.isInteger(months) || months < 2 || months > 120) {
        error.value = "请填写计划名称、首期日期、有效金额和 2 至 120 的期数。";
        return;
      }
      const plan = { id: editing.value ?? crypto.randomUUID(), name: form.name.trim(), firstDueOn: form.due,
        months, principalCents: amount, feeCents: fee };
      const index = billing.installments.findIndex(item => item.id === plan.id);
      if (index < 0) billing.installments.push(plan);
      else billing.installments.splice(index, 1, plan);
    }
  }
  mode.value = null;
}

function remove() {
  const billing = account.value?.billing;
  const item = removing.value;
  if (!billing || !item) return;
  if (item.kind === "statement") billing.statements = billing.statements.filter(row => row.closedOn !== item.key);
  else billing.installments = billing.installments.filter(row => row.id !== item.key);
  removing.value = undefined;
}
</script>

<template>
  <WalletPanel id="credit-billing" tabindex="-1" title="信用卡账单与分期">
    <template v-if="account">
      <div class="billing-toolbar">
        <WalletChoice :model-value="account.id" label="信用账户"
          :choices="creditCards.map(item => ({ value: item.id, label: item.name, icon: item.path }))"
          account-icons @update:model-value="selected = $event" />
        <button class="ht-btn" type="button" @click="openCycle">{{ account.billing ? "调整账单周期" : "设置账单周期" }}</button>
      </div>
      <div v-if="account.billing" class="billing-section">
        <div class="billing-summary tnum">
          <span>下次出账 <strong>{{ nextClosing }}</strong></span>
          <span>对应还款日 <strong>{{ nextDue || "待设置" }}</strong></span>
          <span v-if="progress">本期剩余 <strong class="repay">{{ ledger.formatCurrency(progress.remaining / 100, account.currency) }}</strong></span>
          <span>账面欠款 <strong>{{ ledger.formatCurrency(account.balance, account.currency) }}</strong></span>
          <template v-if="account.creditLimit && account.creditLimit > 0">
            <span>授信额度 <strong>{{ ledger.formatCurrency(account.creditLimit, account.currency) }}</strong></span>
            <span>可用额度 <strong class="avail">{{ ledger.formatCurrency(Math.max(0, account.creditLimit - Math.max(0, account.balance)), account.currency) }}</strong></span>
          </template>
        </div>
        <p v-if="progress?.unverified" class="billing-note">{{ progress.unverified }} 笔旧还款缺少实际入账金额，未计入本期剩余。</p>
        <div class="billing-block">
          <header class="billing-toolbar"><h3>出账记录</h3><button type="button" class="ht-btn" @click="openStatement()">录入账单</button></header>
          <p v-if="!statementHistory.length" class="billing-note">按银行出账金额录入后，钱包会扣减出账日之后已入账的还款。</p>
          <ul v-else class="billing-list">
            <li v-for="statement in statementHistory" :key="statement.closedOn">
              <div class="tnum"><strong>{{ statement.closedOn }}</strong> 出账 <small>应于 {{ statement.dueOn }} 还款</small></div>
              <div class="billing-actions">
                <strong class="tnum repay">{{ ledger.formatCurrency(statement.amountCents / 100, account.currency) }}</strong>
                <button class="ht-btn" type="button" @click="openStatement(statement)">编辑</button>
                <button class="ht-btn" type="button" @click="removing = { kind: 'statement', key: statement.closedOn }">删除</button>
              </div>
            </li>
          </ul>
        </div>
        <div class="billing-block">
          <header class="billing-toolbar"><h3>分期计划</h3><button type="button" class="ht-btn" @click="openPlan()">新增分期</button></header>
          <p class="billing-note">每期按本金和总费用均摊到分，时间表仅用于预计还款。</p>
          <ul class="billing-list">
            <li v-for="{ plan, rows } in planRows" :key="plan.id" class="plan">
              <div class="billing-toolbar">
                <details>
                  <summary>{{ plan.name }} <span class="tnum">· {{ plan.months }} 期</span></summary>
                  <ol class="schedule">
                    <li v-for="row in rows" :key="row.dueOn" class="tnum">
                      <span>{{ row.dueOn }}</span>
                      <span class="repay">{{ ledger.formatCurrency((row.principalCents + row.feeCents) / 100, account.currency) }}</span>
                      <small>费用 {{ ledger.formatCurrency(row.feeCents / 100, account.currency) }}</small>
                    </li>
                  </ol>
                </details>
                <div class="billing-actions">
                  <button class="ht-btn" type="button" @click="openPlan(plan)">编辑</button>
                  <button class="ht-btn" type="button" @click="removing = { kind: 'plan', key: plan.id }">删除</button>
                </div>
              </div>
            </li>
          </ul>
        </div>
      </div>
      <p v-else class="billing-note">设置每月出账日与还款日后，即可录入账单和分期。</p>
    </template>
    <p v-else class="billing-note">请先在账户设置中添加信用账户。</p>
    <WalletDialog v-if="mode" :title="mode === 'cycle' ? '账单周期' : mode === 'statement' ? '信用卡账单' : '分期计划'" @dismiss="mode = null">
      <form class="wallet-fields" @submit.prevent="save">
        <template v-if="mode === 'cycle'">
          <label>每月账单日<input v-model="form.closingDay" type="number" required min="1" max="31" /></label>
          <label>每月还款日<input v-model="form.repayDay" type="number" required min="1" max="31" /></label>
          <p class="wallet-dialog-note">短月按月末处理，还款日取出账后最近的配置日期。</p>
        </template>
        <template v-else-if="mode === 'statement'">
          <WalletDateField :model-value="form.close" :max="ledger.today" label="出账日期" @update:model-value="setClose" />
          <WalletDateField v-model="form.due" label="本期还款日" />
          <label>银行账单应还（{{ account?.currency }}）<input v-model="form.amount" type="text" inputmode="decimal" required /></label>
        </template>
        <template v-else>
          <label>名称<input v-model="form.name" maxlength="200" required /></label>
          <WalletDateField v-model="form.due" label="首期还款日" />
          <label>本金（{{ account?.currency }}）<input v-model="form.amount" type="text" inputmode="decimal" required /></label>
          <label>总费用（{{ account?.currency }}）<input v-model="form.fee" type="text" inputmode="decimal" /></label>
          <label>期数<input v-model="form.months" type="number" required min="2" max="120" /></label>
        </template>
        <p v-if="error" role="alert" class="wallet-dialog-error">{{ error }}</p>
        <div class="wallet-dialog-actions">
          <button type="button" class="ht-btn" @click="mode = null">取消</button>
          <button type="submit" class="ht-btn wallet-primary">保存</button>
        </div>
      </form>
    </WalletDialog>
    <WalletDialog v-if="removing" :title="removing.kind === 'statement' ? '删除出账记录' : '删除分期计划'" @dismiss="removing = undefined">
      <div class="wallet-dialog-actions">
        <button type="button" class="ht-btn" @click="removing = undefined">取消</button>
        <button type="button" class="ht-btn wallet-primary" @click="remove">确认删除</button>
      </div>
    </WalletDialog>
  </WalletPanel>
</template>

<style scoped lang="scss">
#credit-billing { scroll-margin-top: 108px; }
.billing-toolbar, .billing-actions, .billing-summary { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; }
.billing-toolbar { justify-content: space-between; }
.billing-toolbar h3 { font-size: 15px; }
.billing-toolbar > :deep(.choice) { min-width: min(230px, 100%); }
.billing-summary { align-items: baseline; column-gap: 24px; font-size: 13px; }
.billing-summary strong { margin-inline-start: 4px; }
.billing-section { display: grid; gap: 12px; }
.billing-block { border-top: 1px solid var(--ht-line); padding-top: 12px; display: grid; gap: 8px; }
.billing-list, .schedule { margin: 0; padding: 0; list-style: none; }
.billing-list > li { border-bottom: 1px solid var(--ht-line); padding: 8px 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-size: 13px; }
.billing-list > li.plan { display: block; }
.plan .billing-toolbar { align-items: start; }
details { flex: 1 1 235px; }
summary { cursor: pointer; font-weight: 700; }
.schedule { margin-top: 8px; }
.schedule li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 12px; padding: 5px 0; }
.billing-note, small { color: var(--ht-ink-secondary); font-size: 13px; }
.repay { color: var(--ht-money-repay); }
.avail { color: var(--ht-money-income-ink); }
.wallet-fields > label { display: grid; gap: 5px; font-size: 13px; }
.wallet-fields > label input { box-sizing: border-box; width: 100%; min-height: 36px; border: 1px solid var(--ht-line); border-radius: 9px; padding: 0 9px; background: var(--ht-surface); color: var(--ht-ink); font: inherit; }
</style>
