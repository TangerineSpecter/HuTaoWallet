<script setup lang="ts">
import { computed, ref } from "vue";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import CategoryIcon from "@/components/wallet/CategoryIcon.vue";
import { useLedgerStore } from "@/store/ledger";
import { demoMonth } from "@/views/walletDemoData";
import { utils } from "@/utils/utils";

const ledger = useLedgerStore();
const { formatMoney } = utils;

const categoryLimitMap: Record<string, number> = {
  住房: 3500,
  餐饮: 1800,
  娱乐: 600,
  宠物: 500,
  日用品: 800,
  交通: 500,
  通信: 300,
};

const categories = computed(() => {
  const spentMap = new Map(ledger.categoryBreakdown.map((c) => [c.name, c.value]));
  return Object.entries(categoryLimitMap).map(([name, limit]) => {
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
  categories.value.filter((c) => c.used >= 85).sort((a, b) => b.used - a.used)
);

const onlyAttention = ref(false);
const visibleCategories = computed(() =>
  onlyAttention.value ? attention.value : categories.value
);

const editingBudget = ref(false);
const budgetPresets = [6000, 8000, 10000, 12000];

function setBudget(val: number) {
  if (val > 0) {
    ledger.monthlyBudget = val;
  }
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
    :scope="demoMonth"
  >
    <template #actions>
      <button type="button" class="budget-edit-btn" @click="editingBudget = !editingBudget">
        {{ editingBudget ? "完成调整" : "调整总预算" }}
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
            <span class="sym">¥</span>
            <span class="int">{{ splitAmount(ledger.remainingBudget).int }}</span>
            <span class="dec">.{{ splitAmount(ledger.remainingBudget).dec }}</span>
          </div>
        </div>

        <div v-if="editingBudget" class="budget-presets" aria-label="快速调整月度总预算">
          <button
            v-for="preset in budgetPresets"
            :key="preset"
            type="button"
            class="preset-chip tnum"
            :class="{ 'is-active': ledger.monthlyBudget === preset }"
            @click="setBudget(preset)"
          >
            ¥{{ preset.toLocaleString("zh-CN") }}
          </button>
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
          <dd class="ht-kpi-val ht-kpi-val--income tnum">{{ formatMoney(ledger.remainingBudget / 2) }}</dd>
          <dd class="ht-kpi-sub tnum">距月末剩余 2 天</dd>
        </div>
      </dl>
    </WalletPanel>

    <!-- 分类预算明细与预警 -->
    <div class="wallet-grid">
      <WalletPanel title="分类预算" :subtitle="`${visibleCategories.length} 个分类`">
        <template #actions>
          <div class="ht-seg" role="group" aria-label="筛选分类预算">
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
              <button
                type="button"
                class="quick-log-link"
                @click="openCategoryExpense(category.name, category.icon)"
              >
                + 记一笔
              </button>
            </div>
          </li>
        </ul>
        <p v-else class="ht-empty">目前各分类的预算使用率均低于 85%。</p>
      </WalletPanel>

      <WalletPanel title="预算预警" subtitle="使用率 ≥ 85%">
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
        <p v-else class="ht-empty">本月暂无预算预警，消费节奏良好。</p>
      </WalletPanel>
    </div>
  </WalletPage>
</template>

<style scoped lang="scss">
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

.budget-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.preset-chip {
  height: 30px;
  padding: 0 11px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  &.is-active {
    border-color: var(--ht-accent-border);
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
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
