<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import CategoryIcon from "@/components/wallet/CategoryIcon.vue";
import { useLedgerStore } from "@/store/ledger";
import WalletChoice from "@/components/wallet/WalletChoice.vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import { monthlyDueDate, shiftMonth, type PeriodicRule } from "../../../server/src/walletSchedule";

const ledger = useLedgerStore();
const formatMoney = (amount: number, currency?: string) => ledger.formatCurrency(amount, currency);
const rules = computed(() => ledger.periodicRules);
const nextMonth = computed(() => shiftMonth(ledger.currentMonth, 1));
const nextMonthLabel = computed(() => {
  const [year, month] = nextMonth.value.split("-").map(Number);
  return `${year} 年 ${month} 月`;
});
function nextDue(rule: PeriodicRule) {
  return monthlyDueDate(nextMonth.value, rule.day);
}
const filters = ["全部", "支出", "收入"] as const;
const filter = ref<(typeof filters)[number]>("全部");
const activeRules = computed(() => rules.value.filter(rule => rule.active));
const upcoming = computed(() => activeRules.value.slice().sort((a, b) => nextDue(a).localeCompare(nextDue(b))));
const currencyFor = (rule: PeriodicRule) => ledger.getAccountCurrency(rule.account);
function total(kind: PeriodicRule["kind"]) {
  return activeRules.value.filter(rule => rule.kind === kind).reduce((sum, rule) => {
    const amount = ledger.convertAmount(rule.amount, currencyFor(rule), ledger.baseCurrency);
    return Number.isFinite(amount) ? sum + amount : sum;
  }, 0);
}
const baseSymbol = computed(() => ledger.exchangeRates.find(rate => rate.code === ledger.baseCurrency)?.symbol ?? ledger.baseCurrency);
const missingRates = computed(() => activeRules.value.some(rule =>
  !Number.isFinite(ledger.convertAmount(rule.amount, currencyFor(rule), ledger.baseCurrency))
));
const outgoing = computed(() => total("支出"));
const incoming = computed(() => total("收入"));
const fixedNet = computed(() => incoming.value - outgoing.value);
const outgoingCount = computed(() => activeRules.value.filter(rule => rule.kind === "支出").length);
const visibleRules = computed(() => rules.value.filter(rule => filter.value === "全部" || rule.kind === filter.value));
const incomeShare = computed(() => {
  const sum = incoming.value + outgoing.value;
  return sum > 0 ? (incoming.value / sum) * 100 : 0;
});
const editing = ref(false);
const deleting = ref<PeriodicRule | null>(null);
const draft = reactive({ id: "", name: "", kind: "支出" as PeriodicRule["kind"], book: "", category: "",
  account: "", day: "", amount: "", autoPost: false, error: "" });
const bookChoices = computed(() => ledger.books.map(name => ({ value: name, label: name })));
const categoryChoices = computed(() => ledger.getCategoriesForBook(draft.book || ledger.currentBook)
  .filter(category => category.type === (draft.kind === "收入" ? 1 : 0))
  .map(category => ({ value: category.name, label: category.name, icon: category.icon })));
const accountChoices = computed(() => (["资金账户", "充值账户", "理财账户", "信用账户"] as const).flatMap(group =>
  [...ledger.accounts, ...ledger.debtAccounts].filter(account => account.category === group).map(account => ({
    value: account.name, label: `${account.name} · ${account.currency}`, icon: account.path, group,
  }))
));
function resetCategory() {
  draft.category = categoryChoices.value[0]?.value ?? "";
}
function editRule(rule?: PeriodicRule) {
  Object.assign(draft, { id: rule?.id ?? "", name: rule?.name ?? "", kind: rule?.kind ?? "支出",
    book: rule?.book ?? ledger.currentBook, category: rule?.category ?? "",
    account: rule?.account ?? accountChoices.value[0]?.value ?? "", day: String(rule?.day ?? 1),
    amount: rule ? String(rule.amount) : "", autoPost: rule?.autoPost ?? false, error: "" });
  if (!categoryChoices.value.some(category => category.value === draft.category)) resetCategory();
  editing.value = true;
}
function saveRule() {
  const name = draft.name.trim();
  const amount = Number(draft.amount);
  const day = Number(draft.day);
  const category = categoryChoices.value.find(item => item.value === draft.category);
  if (!name || !category || !ledger.books.includes(draft.book) || !accountChoices.value.some(item => item.value === draft.account) ||
    !Number.isInteger(day) || day < 1 || day > 31 || !Number.isFinite(amount) || amount < .01 || amount > 1e12) {
    draft.error = "请填写有效的账单名称、金额、日期、分类和账户。";
    return;
  }
  const previous = rules.value.find(rule => rule.id === draft.id);
  const rule: PeriodicRule = {
    id: previous?.id ?? `rule-${crypto.randomUUID()}`, name, amount, day, kind: draft.kind,
    book: draft.book, category: category.value, iconSvg: category.icon, account: draft.account,
    active: previous?.active ?? true, autoPost: draft.autoPost,
    startsOn: previous && (previous.autoPost || !draft.autoPost) ? previous.startsOn ?? ledger.today : ledger.today,
    processedThrough: previous?.processedThrough,
  };
  if (previous) Object.assign(previous, rule);
  else ledger.periodicRules.push(rule);
  ledger.refreshWalletDay();
  editing.value = false;
}
function toggleRule(rule: PeriodicRule) {
  rule.active = !rule.active;
  if (rule.active) {
    rule.startsOn = ledger.today;
    ledger.refreshWalletDay();
  }
}
function removeRule() {
  const id = deleting.value?.id;
  ledger.periodicRules = ledger.periodicRules.filter(rule => rule.id !== id);
  deleting.value = null;
}
function bookedThisMonth(rule: PeriodicRule) {
  return ledger.bookedOccurrences.has(`${rule.id}/${ledger.currentMonth}`);
}

function splitAmount(value: number) {
  const fixed = Math.abs(value).toFixed(2);
  const [rawInt, dec] = fixed.split(".");
  return { int: Number(rawInt).toLocaleString("zh-CN"), dec };
}

</script>

<template>
  <WalletPage
    title="周期"
    description="管理固定收支、手动入账与下期安排。"
    :scope="nextMonthLabel"
  >
    <template #actions>
      <button type="button" class="ht-btn" @click="editRule()">新增规则</button>
    </template>
    <!-- 固定收支概览 -->
    <WalletPanel title="每月固定收支">
      <div class="period-hero">
        <div>
          <div class="period-hero__label">预计固定净结余</div>
          <div class="period-hero__val tnum">
            <span class="sym">{{ fixedNet < 0 ? "−" : "" }}{{ baseSymbol }}</span>
            <span class="int">{{ splitAmount(fixedNet).int }}</span>
            <span class="dec">.{{ splitAmount(fixedNet).dec }}</span>
          </div>
        </div>

        <div v-if="incoming + outgoing > 0" class="period-hero__ratio">
          <div class="ratio-meta tnum">
            <span><i class="dot dot--income" /> 固定收入 {{ incomeShare.toFixed(0) }}%</span>
            <span><i class="dot dot--expense" /> 固定支出 {{ (100 - incomeShare).toFixed(0) }}%</span>
          </div>
          <div class="ratio-bar" aria-hidden="true">
            <span class="ratio-bar__in" :style="{ width: incomeShare + '%' }" />
            <span class="ratio-bar__out" :style="{ width: 100 - incomeShare + '%' }" />
          </div>
        </div>
      </div>

      <dl class="ht-kpi-strip">
        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--expense" />
            预计固定支出
          </dt>
          <dd class="ht-kpi-val ht-kpi-val--expense tnum">{{ formatMoney(outgoing) }}</dd>
          <dd class="ht-kpi-sub tnum">共 {{ outgoingCount }} 项生效支出</dd>
        </div>

        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--income" />
            预计固定收入
          </dt>
          <dd class="ht-kpi-val ht-kpi-val--income tnum">{{ formatMoney(incoming) }}</dd>
          <dd class="ht-kpi-sub">每月稳定入账项</dd>
        </div>

        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--transfer" />
            生效中周期
          </dt>
          <dd class="ht-kpi-val tnum">{{ activeRules.length }} 项</dd>
          <dd class="ht-kpi-sub tnum">共 {{ rules.length }} 条规则（支持一键暂停）</dd>
        </div>
      </dl>
      <p v-if="missingRates" class="ht-empty">部分账户缺少汇率，汇总金额暂未计入对应规则。</p>
    </WalletPanel>

    <!-- 规则列表与下月日程 -->
    <div class="wallet-grid period-grid">
      <WalletPanel title="周期账单" :subtitle="`${visibleRules.length} 项规则`">
        <template #actions>
          <div class="ht-seg" role="group" aria-label="筛选周期账单">
            <button
              v-for="option in filters"
              :key="option"
              type="button"
              :class="{ 'is-active': filter === option }"
              @click="filter = option"
            >
              {{ option }}
            </button>
          </div>
        </template>

        <ul v-if="visibleRules.length" class="ht-list">
          <li
            v-for="rule in visibleRules"
            :key="rule.id"
            class="ht-row rule-row"
            :class="{ 'is-paused': !rule.active }"
          >
            <div class="ht-row__identity">
              <span
                class="ht-icon-box"
                :class="rule.kind === '收入' ? 'ht-icon-box--income' : 'ht-icon-box--expense'"
              >
                <CategoryIcon
                  :icon="rule.iconSvg"
                  :tone="rule.kind === '收入' ? 'income' : 'expense'"
                  :size="18"
                />
              </span>
              <div>
                <div class="ht-row__title">{{ rule.name }}</div>
                <div class="ht-row__sub tnum">{{ rule.account }} · 每月 {{ rule.day }} 日 · {{ rule.autoPost ? "自动入账" : "手动入账" }}</div>
              </div>
            </div>

            <div class="ht-row__right">
              <div>
                <div
                  class="rule-amount tnum"
                  :class="rule.kind === '收入' ? 'rule-amount--in' : 'rule-amount--out'"
                >
                  {{ rule.kind === "收入" ? "+" : "-" }}{{ formatMoney(rule.amount, currencyFor(rule)) }}
                </div>
                <div class="ht-row__sub">{{ rule.active ? rule.kind : "已暂停" }}</div>
              </div>

              <button
                type="button"
                class="log-now-btn"
                title="按此规则立即记一笔"
                :disabled="bookedThisMonth(rule)"
                @click="ledger.openRuleOccurrence(rule.id)"
              >
                {{ bookedThisMonth(rule) ? "本月已入账" : "入账" }}
              </button>

              <button
                type="button"
                role="switch"
                class="ht-switch"
                :class="{ 'is-on': rule.active }"
                :aria-checked="rule.active"
                :aria-label="`${rule.name} 周期开关`"
                @click="toggleRule(rule)"
              >
                <span class="ht-switch__thumb" />
              </button>
            </div>
            <div class="rule-actions">
              <button type="button" class="log-now-btn" :aria-label="`编辑 ${rule.name} 规则`" @click="editRule(rule)">编辑</button>
              <button type="button" class="log-now-btn" :aria-label="`删除 ${rule.name} 规则`" @click="deleting = rule">删除</button>
            </div>
          </li>
        </ul>
        <p v-else class="ht-empty">{{ rules.length ? "当前筛选下没有规则。" : "还没有周期规则。可新增房租、工资或订阅等固定账单。" }}</p>
      </WalletPanel>

      <WalletPanel title="下期收支安排" :subtitle="nextMonthLabel">
        <ol v-if="upcoming.length" class="ht-list">
          <li v-for="rule in upcoming" :key="rule.id" class="ht-row">
            <div class="ht-row__identity">
              <time class="date-badge tnum" :datetime="nextDue(rule)">
                {{ nextDue(rule).slice(5).replace("-", "/") }}
              </time>
              <div>
                <div class="ht-row__title">{{ rule.name }}</div>
                <div class="ht-row__sub">{{ rule.account }} · {{ rule.category }}</div>
              </div>
            </div>
            <strong class="rule-amount tnum" :class="rule.kind === '收入' ? 'rule-amount--in' : 'rule-amount--out'">
              {{ rule.kind === "收入" ? "+" : "−" }}{{ formatMoney(rule.amount, currencyFor(rule)) }}
            </strong>
          </li>
        </ol>
        <p v-else class="ht-empty">当前没有生效中的周期规则。</p>
      </WalletPanel>
    </div>
    <WalletDialog v-if="editing" :title="draft.id ? '编辑周期规则' : '新增周期规则'" @dismiss="editing = false">
      <form @submit.prevent="saveRule">
        <label class="wallet-field">账单名称<input v-model.trim="draft.name" maxlength="80" required /></label>
        <div class="period-fields">
          <WalletChoice :model-value="draft.kind" label="类型" :choices="[{ value: '支出', label: '支出' }, { value: '收入', label: '收入' }]"
            @update:model-value="draft.kind = $event === '收入' ? '收入' : '支出'; resetCategory()" />
          <WalletChoice :model-value="draft.book" label="账本" :choices="bookChoices"
            @update:model-value="draft.book = $event; resetCategory()" />
          <WalletChoice v-model="draft.category" label="分类" :choices="categoryChoices" up />
          <WalletChoice v-model="draft.account" label="入账账户" :choices="accountChoices" up account-icons />
          <label class="wallet-field">金额（{{ ledger.getAccountCurrency(draft.account) }}）
            <input v-model="draft.amount" type="number" min="0.01" max="1000000000000" step="0.01" inputmode="decimal" required />
          </label>
          <label class="wallet-field">每月几日
            <input v-model="draft.day" type="number" min="1" max="31" step="1" inputmode="numeric" required />
          </label>
        </div>
        <p class="wallet-dialog-note">当月没有该日期时，按月末处理。</p>
        <label class="period-auto"><input v-model="draft.autoPost" type="checkbox" /> 到期自动入账</label>
        <p v-if="draft.autoPost" class="wallet-dialog-note">启用后从当天起计算，服务重启时会补记启用期间到期的账单。</p>
        <p v-if="!accountChoices.length" class="wallet-dialog-note">请先在设置中添加账户。</p>
        <p v-if="draft.error" class="wallet-dialog-error" role="alert">{{ draft.error }}</p>
        <div class="wallet-dialog-actions">
          <button class="ht-btn" type="button" @click="editing = false">取消</button>
          <button class="ht-btn wallet-primary" type="submit">保存规则</button>
        </div>
      </form>
    </WalletDialog>
    <WalletDialog v-if="deleting" title="删除周期规则" @dismiss="deleting = null">
      <div class="wallet-fields">
        <p class="wallet-dialog-note">删除「{{ deleting.name }}」的未来安排，保留历史流水。</p>
        <div class="wallet-dialog-actions">
          <button class="ht-btn" type="button" @click="deleting = null">取消</button>
          <button class="ht-btn wallet-primary" type="button" @click="removeRule">删除规则</button>
        </div>
      </div>
    </WalletDialog>
  </WalletPage>
</template>

<style scoped lang="scss">
.period-grid { align-items: stretch; }
.period-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.period-auto { display: flex; align-items: center; gap: 8px; font-size: 13px; }
.rule-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; }
.log-now-btn:disabled { opacity: .56; cursor: default; }
.rule-row { flex-wrap: wrap; }
@media (max-width: 480px) {
  .rule-actions { width: 100%; }
}

.period-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
}

.period-hero__label {
  font-size: 13px;
  color: var(--ht-ink-secondary);
  margin-bottom: 6px;
}

.period-hero__val {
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

.period-hero__ratio {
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

  &__in {
    background: var(--ht-money-income);
    border-radius: var(--ht-radius-pill);
  }

  &__out {
    background: var(--ht-money-expense);
    border-radius: var(--ht-radius-pill);
  }
}

.rule-row.is-paused {
  opacity: 0.56;
}

.rule-amount {
  font-size: 14.5px;
  font-weight: 700;

  &--in { color: var(--ht-money-income); }
  &--out { color: var(--ht-money-expense); }
}

.log-now-btn {
  height: 26px;
  padding: 0 9px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.14s ease, color 0.14s ease;

  &:hover {
    border-color: var(--ht-accent-border);
    color: var(--ht-accent);
  }
}

.ht-switch {
  position: relative;
  width: 36px;
  height: 20px;
  padding: 2px;
  border: 0;
  border-radius: var(--ht-radius-pill);
  background: #dcdfe6;
  cursor: pointer;
  flex: none;
  transition: background 0.18s ease;

  &.is-on {
    background: var(--ht-money-income);
  }
}

.ht-switch__thumb {
  display: block;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(20, 21, 24, 0.18);
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);

  .ht-switch.is-on & {
    transform: translateX(16px);
  }
}

.date-badge {
  flex: none;
  padding: 5px 8px;
  border-radius: 8px;
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 12px;
  font-weight: 700;
}
</style>
