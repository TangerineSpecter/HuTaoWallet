<script setup lang="ts">
import { computed, ref } from "vue";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import CategoryIcon from "@/components/wallet/CategoryIcon.vue";
import { useLedgerStore } from "@/store/ledger";
import { utils } from "@/utils/utils";

const ledger = useLedgerStore();
const { formatMoney } = utils;

const rules = computed(() => ledger.periodicRules);
const [year, month] = ledger.currentMonth.split("-").map(Number);
const nextMonth = new Date(year, month, 1);
const nextMonthNumber = nextMonth.getMonth() + 1;
const nextMonthLabel = `${nextMonth.getFullYear()} 年 ${nextMonthNumber} 月`;
const nextMonthPrefix = `${nextMonth.getFullYear()}-${String(nextMonthNumber).padStart(2, "0")}`;

function dueDay(day: number) {
  const lastDay = new Date(nextMonth.getFullYear(), nextMonthNumber, 0).getDate();
  return String(Math.min(day, lastDay)).padStart(2, "0");
}

const filters = ["全部", "支出", "收入"] as const;
const filter = ref<(typeof filters)[number]>("全部");

const activeRules = computed(() => rules.value.filter((rule) => rule.active));
const upcoming = computed(() =>
  activeRules.value.filter((rule) => rule.kind === "支出").sort((a, b) => a.day - b.day)
);
const outgoing = computed(() =>
  upcoming.value.reduce((sum, rule) => sum + rule.amount, 0)
);
const incoming = computed(() =>
  activeRules.value
    .filter((rule) => rule.kind === "收入")
    .reduce((sum, rule) => sum + rule.amount, 0)
);
const fixedNet = computed(() => incoming.value - outgoing.value);

const visibleRules = computed(() =>
  rules.value.filter((rule) => filter.value === "全部" || rule.kind === filter.value)
);

const incomeShare = computed(() => {
  const sum = incoming.value + outgoing.value;
  return sum > 0 ? (incoming.value / sum) * 100 : 50;
});

function splitAmount(value: number) {
  const fixed = Math.abs(value).toFixed(2);
  const [rawInt, dec] = fixed.split(".");
  return { int: Number(rawInt).toLocaleString("zh-CN"), dec };
}

function recordRuleNow(rule: (typeof rules.value)[number]) {
  ledger.openRecordModal({
    type: rule.kind === "收入" ? 1 : 0,
    category: rule.category,
    name: rule.name,
    amount: rule.amount,
    account: rule.account,
    requirePresetAccount: true,
    icon: rule.iconSvg,
    remark: `${rule.account} · 周期账单入账`,
  });
}
</script>

<template>
  <WalletPage
    title="周期"
    description="查看每月固定收支规则与下期扣款安排。"
    :scope="nextMonthLabel"
  >
    <!-- 固定收支概览 -->
    <WalletPanel title="每月固定收支">
      <div class="period-hero">
        <div>
          <div class="period-hero__label">预计固定净结余</div>
          <div class="period-hero__val tnum">
            <span class="sym">{{ fixedNet < 0 ? "-¥" : "¥" }}</span>
            <span class="int">{{ splitAmount(fixedNet).int }}</span>
            <span class="dec">.{{ splitAmount(fixedNet).dec }}</span>
          </div>
        </div>

        <div class="period-hero__ratio">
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
          <dd class="ht-kpi-sub tnum">共 {{ upcoming.length }} 项生效支出</dd>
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
    </WalletPanel>

    <!-- 规则列表与下月日程 -->
    <div class="wallet-grid">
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

        <ul class="ht-list">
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
                <div class="ht-row__sub tnum">{{ rule.account }} · 每月 {{ rule.day }} 日</div>
              </div>
            </div>

            <div class="ht-row__right">
              <div>
                <div
                  class="rule-amount tnum"
                  :class="rule.kind === '收入' ? 'rule-amount--in' : 'rule-amount--out'"
                >
                  {{ rule.kind === "收入" ? "+" : "-" }}{{ formatMoney(rule.amount) }}
                </div>
                <div class="ht-row__sub">{{ rule.active ? rule.kind : "已暂停" }}</div>
              </div>

              <button
                type="button"
                class="log-now-btn"
                title="按此规则立即记一笔"
                @click="recordRuleNow(rule)"
              >
                入账
              </button>

              <button
                type="button"
                role="switch"
                class="ht-switch"
                :class="{ 'is-on': rule.active }"
                :aria-checked="rule.active"
                :aria-label="`${rule.name} 周期开关`"
                @click="rule.active = !rule.active"
              >
                <span class="ht-switch__thumb" />
              </button>
            </div>
          </li>
        </ul>
      </WalletPanel>

      <WalletPanel title="下期扣款安排" :subtitle="nextMonthLabel">
        <ol v-if="upcoming.length" class="ht-list">
          <li v-for="rule in upcoming" :key="rule.id" class="ht-row">
            <div class="ht-row__identity">
              <time class="date-badge tnum" :datetime="nextMonthPrefix + '-' + dueDay(rule.day)">
                {{ nextMonthNumber }}/{{ dueDay(rule.day) }}
              </time>
              <div>
                <div class="ht-row__title">{{ rule.name }}</div>
                <div class="ht-row__sub">{{ rule.account }} · {{ rule.category }}</div>
              </div>
            </div>
            <strong class="rule-amount rule-amount--out tnum">-{{ formatMoney(rule.amount) }}</strong>
          </li>
        </ol>
        <p v-else class="ht-empty">当前没有生效中的固定支出规则。</p>
      </WalletPanel>
    </div>
  </WalletPage>
</template>

<style scoped lang="scss">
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
  background: var(--ht-money-expense-bg);
  color: var(--ht-money-expense);
  font-size: 12px;
  font-weight: 700;
}
</style>
