<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import WalletChoice from "@/components/wallet/WalletChoice.vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import { daysUntil, monthlyDueDate } from "../../../server/src/walletSchedule";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import CategoryIcon from "@/components/wallet/CategoryIcon.vue";
import { useLedgerStore } from "@/store/ledger";

const ledger = useLedgerStore();
const formatMoney = (value: number) => ledger.formatCurrency(value);

const scope = computed(() => {
  const [year, month] = ledger.currentMonth.split("-").map(Number);
  return `${year} 年 ${month} 月`;
});
const daysRemaining = computed(() => daysUntil(ledger.today, monthlyDueDate(ledger.currentMonth, 31)) + 1);
const baseSymbol = computed(() => ledger.exchangeRates.find(rate => rate.code === ledger.baseCurrency)?.symbol ?? ledger.baseCurrency);
const dailyAvailable = computed(() => ledger.remainingBudget / daysRemaining.value);

const categories = computed(() => {
  const spentMap = new Map(ledger.categoryBreakdown.map((c) => [c.name, c.value]));
  return Object.entries(ledger.categoryLimits).map(([name, limit]) => {
    const amount = spentMap.get(name) || 0;
    const balance = limit - amount;
    const used = limit > 0 ? (amount / limit) * 100 : 0;
    const meta = ledger.currentCategories.find((c) => c.name === name);
    return {
      name,
      limit,
      amount,
      balance,
      used,
      icon: meta?.icon || "#icon-duizhangdan",
    };
  });
});

const attention = computed(() =>
  ledger.budgetReminder ? categories.value.filter(c => c.used >= 85).sort((a, b) => b.used - a.used) : []
);

const onlyAttention = ref(false);
const visibleCategories = computed(() =>
  onlyAttention.value && ledger.budgetReminder ? attention.value : categories.value
);

const editing = ref<"total" | "category" | null>(null);
const draft = reactive({ category: "", amount: "", original: "", error: "" });
const categoryChoices = computed(() => {
  const matches = new Map(ledger.currentCategories.filter(item => item.type === 0)
    .map(item => [item.name, { value: item.name, label: item.name, icon: item.icon }]));
  for (const name of Object.keys(ledger.categoryLimits)) {
    if (!matches.has(name)) matches.set(name, { value: name, label: name, icon: "#icon-duizhangdan" });
  }
  return [...matches.values()];
});

function editBudget(mode: "total" | "category", name = "") {
  editing.value = mode;
  draft.error = "";
  draft.original = name;
  draft.category = name || categoryChoices.value.find(item => !Object.hasOwn(ledger.categoryLimits, item.value))?.value || "";
  draft.amount = mode === "total" ? String(ledger.monthlyBudget) : String(ledger.categoryLimits[name] ?? "");
}

function storeBudget() {
  const val = Number(draft.amount);
  if (draft.amount === "" || !Number.isFinite(val) || val < 0 || val > 1e12) {
    draft.error = "请输入有效的预算金额。";
    return;
  }
  if (editing.value === "total") {
    ledger.monthlyBudget = val;
  } else {
    if (!draft.category || (!draft.original && Object.hasOwn(ledger.categoryLimits, draft.category))) {
      draft.error = "请选择尚未配置预算的分类。";
      return;
    }
    if (val === 0) delete ledger.categoryLimits[draft.category];
    else ledger.categoryLimits[draft.category] = val;
  }
  editing.value = null;
}

function splitAmount(value: number) {
  const fixed = Math.abs(value).toFixed(2);
  const [rawInt, dec] = fixed.split(".");
  return { int: Number(rawInt).toLocaleString("zh-CN"), dec };
}

function openCategoryExpense(catName: string, icon: string) {
  ledger.openRecordModal({ type: 0, category: catName, icon });
}
</script>

<template>
  <WalletPage
    title="预算"
    description="跟踪月度总预算与各消费分类执行进度。"
    :scope="scope"
  >
    <template #actions>
      <button type="button" class="budget-edit-btn" @click="editBudget('total')">
        调整总预算
      </button>
    </template>

    <!-- 总预算执行面板 -->
    <WalletPanel title="本月预算">
      <div class="budget-hero">
        <div>
          <div class="budget-hero__label">
            剩余可支配预算
            <span class="pct-pill tnum" :class="{ 'is-warn': ledger.budgetUsedPercent >= 85 }">
              已用 {{ ledger.budgetUsedPercent }}%
            </span>
          </div>
          <div class="budget-hero__val tnum">
            <span class="sym">{{ baseSymbol }}</span>
            <span class="int">{{ splitAmount(ledger.remainingBudget).int }}</span>
            <span class="dec">.{{ splitAmount(ledger.remainingBudget).dec }}</span>
          </div>
        </div>

      </div>

      <div class="overall-track" role="progressbar" :aria-valuenow="ledger.budgetUsedPercent" aria-valuemin="0" aria-valuemax="100">
        <span
          class="overall-track__fill"
          :class="{ 'is-warn': ledger.budgetUsedPercent >= 85 }"
          :style="{ width: ledger.budgetUsedPercent + '%' }"
        />
      </div>

      <dl class="ht-kpi-strip">
        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--expense" />
            本月已支出
          </dt>
          <dd class="ht-kpi-val ht-kpi-val--expense tnum">{{ formatMoney(ledger.monthlyExpense) }}</dd>
          <dd class="ht-kpi-sub">实时同步当月消费流水</dd>
        </div>

        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--transfer" />
            月度总预算
          </dt>
          <dd class="ht-kpi-val tnum">{{ formatMoney(ledger.monthlyBudget) }}</dd>
          <dd class="ht-kpi-sub">可在右上角快速调整额度</dd>
        </div>

        <div class="ht-kpi-cell">
          <dt class="ht-kpi-label">
            <span class="ht-kpi-dot ht-kpi-dot--income" />
            剩余日均可用
          </dt>
          <dd class="ht-kpi-val ht-kpi-val--income tnum">{{ formatMoney(dailyAvailable) }}</dd>
          <dd class="ht-kpi-sub tnum">含今天还剩 {{ daysRemaining }} 天</dd>
        </div>
      </dl>
    </WalletPanel>

    <!-- 分类预算明细与预警 -->
    <div class="wallet-grid">
      <WalletPanel title="分类预算" :subtitle="`${visibleCategories.length} 个分类`">
        <template #actions>
          <button class="ht-btn" type="button" @click="editBudget('category')">新增分类预算</button>
          <div v-if="ledger.budgetReminder" class="ht-seg" role="group" aria-label="筛选分类预算">
            <button type="button" :class="{ 'is-active': !onlyAttention }" @click="onlyAttention = false">
              全部
            </button>
            <button type="button" :class="{ 'is-active': onlyAttention }" @click="onlyAttention = true">
              需关注 ({{ attention.length }})
            </button>
          </div>
        </template>

        <ul v-if="visibleCategories.length" class="ht-list">
          <li v-for="category in visibleCategories" :key="category.name" class="budget-item">
            <div class="budget-item__top">
              <div class="ht-row__identity">
                <span
                  class="ht-icon-box"
                  :class="category.balance < 0 ? 'ht-icon-box--expense' : ''"
                >
                  <CategoryIcon
                    :icon="category.icon"
                    :tone="category.balance < 0 ? 'expense' : 'neutral'"
                    :size="18"
                  />
                </span>
                <div>
                  <div class="ht-row__title">{{ category.name }}</div>
                  <div class="ht-row__sub tnum">已用 {{ category.used.toFixed(0) }}%</div>
                </div>
              </div>

              <div class="budget-item__nums tnum">
                <strong :class="category.balance < 0 ? 'amt-over' : 'amt-expense'">
                  {{ formatMoney(category.amount) }}
                </strong>
                <span class="amt-limit"> / {{ formatMoney(category.limit) }}</span>
              </div>
            </div>

            <div class="cat-track" aria-hidden="true">
              <span
                class="cat-track__fill"
                :class="{
                  'is-over': category.balance < 0,
                  'is-near': category.balance >= 0 && category.used >= 85,
                }"
                :style="{ width: Math.min(category.used, 100) + '%' }"
              />
            </div>

            <div class="budget-item__foot tnum">
              <span :class="category.balance < 0 ? 'amt-over' : 'amt-ok'">
                {{ category.balance < 0 ? "超出预算" : "剩余可用" }} {{ formatMoney(Math.abs(category.balance)) }}
              </span>
              <div class="category-actions">
              <button type="button" class="quick-log-link" :aria-label="`调整 ${category.name} 预算`" @click="editBudget('category', category.name)">调整</button>
              <button
                type="button"
                class="quick-log-link"
                @click="openCategoryExpense(category.name, category.icon)"
              >
                + 记一笔
              </button>
              </div>
            </div>
          </li>
        </ul>
        <p v-else class="ht-empty">{{ onlyAttention && ledger.budgetReminder ? "目前没有达到预警线的分类预算。" : "还没有配置分类预算。" }}</p>
      </WalletPanel>

      <WalletPanel title="预算预警" :subtitle="ledger.budgetReminder ? '使用率 ≥ 85%' : '已关闭'">
        <ul v-if="attention.length" class="ht-list">
          <li v-for="category in attention" :key="category.name" class="ht-row warn-row">
            <div class="ht-row__identity">
              <span class="ht-icon-box ht-icon-box--expense">
                <CategoryIcon :icon="category.icon" tone="expense" :size="18" />
              </span>
              <div>
                <div class="ht-row__title">{{ category.name }}</div>
                <div class="ht-row__sub">
                  {{ category.balance < 0 ? "已超出本月预算" : "接近预算上限" }}
                </div>
              </div>
            </div>

            <div class="ht-row__right tnum">
              <div>
                <div class="warn-amt">
                  {{ category.balance < 0 ? "+" : "" }}{{ formatMoney(Math.abs(category.balance)) }}
                </div>
                <div class="ht-row__sub">{{ category.balance < 0 ? "超支金额" : "仅余可用" }}</div>
              </div>
            </div>
          </li>
        </ul>
        <p v-else class="ht-empty">{{ ledger.budgetReminder ? "本月暂无预算预警。" : "可在设置的提醒偏好中开启。" }}</p>
      </WalletPanel>
    </div>
    <WalletDialog v-if="editing" :title="editing === 'total' ? '调整月度总预算' : draft.original ? '调整分类预算' : '新增分类预算'" @dismiss="editing = null">
      <form @submit.prevent="storeBudget">
        <WalletChoice v-if="editing === 'category' && !draft.original" v-model="draft.category" label="支出分类" inline :choices="categoryChoices.filter(item => !Object.hasOwn(ledger.categoryLimits, item.value))" />
        <p v-if="draft.original" class="wallet-dialog-note">{{ draft.original }}</p>
        <label class="wallet-field">
          预算金额（{{ ledger.baseCurrency }}）
          <input v-model="draft.amount" type="number" min="0" max="1000000000000" step="0.01" inputmode="decimal" required />
        </label>
        <p class="wallet-dialog-note">{{ editing === "total" ? "输入 0 可清除总预算。" : "输入 0 可移除该分类的预算。" }}</p>
        <p v-if="draft.error" class="wallet-dialog-error" role="alert">{{ draft.error }}</p>
        <div class="wallet-dialog-actions">
          <button class="ht-btn" type="button" @click="editing = null">取消</button>
          <button class="ht-btn wallet-primary" type="submit">保存预算</button>
        </div>
      </form>
    </WalletDialog>
  </WalletPage>
</template>

<style scoped lang="scss">
.category-actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.budget-edit-btn {
  height: 30px;
  padding: 0 12px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;

  &:hover {
    border-color: var(--ht-accent-border);
    color: var(--ht-accent);
  }
}

.budget-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
}

.budget-hero__label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--ht-ink-secondary);
  margin-bottom: 6px;
}

.pct-pill {
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-money-transfer-bg);
  color: var(--ht-money-transfer);
  font-size: 11.5px;
  font-weight: 650;

  &.is-warn {
    background: var(--ht-money-expense-bg);
    color: var(--ht-money-expense);
  }
}

.budget-hero__val {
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

.overall-track {
  height: 7px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  overflow: hidden;
}

.overall-track__fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--ht-money-transfer);
  transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1);

  &.is-warn {
    background: var(--ht-accent);
  }
}

.budget-item {
  padding: 14px 4px;
  display: flex;
  flex-direction: column;
  gap: 9px;

  &:first-child { padding-top: 6px; }
  &:last-child { padding-bottom: 4px; }
}

.budget-item__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.budget-item__nums {
  font-size: 14px;

  .amt-expense {
    color: var(--ht-money-expense);
  }

  .amt-over {
    color: var(--ht-accent);
  }

  .amt-limit {
    font-size: 12.5px;
    color: var(--ht-ink-muted);
  }
}

.cat-track {
  height: 6px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  overflow: hidden;
}

.cat-track__fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--ht-money-transfer);
  transition: width 0.3s ease;

  &.is-near {
    background: #eab308;
  }

  &.is-over {
    background: var(--ht-money-expense);
  }
}

.budget-item__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;

  .amt-ok {
    color: var(--ht-ink-secondary);
  }

  .amt-over {
    color: var(--ht-money-expense);
    font-weight: 600;
  }
}

.quick-log-link {
  border: 0;
  padding: 2px 6px;
  border-radius: 6px;
  background: transparent;
  color: var(--ht-ink-muted);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-money-expense);
  }
}

.warn-amt {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--ht-money-expense);
}
</style>
