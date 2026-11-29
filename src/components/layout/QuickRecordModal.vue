<template>
  <Teleport to="body">
    <Transition name="drawer-fade">
      <div
        v-if="ledger.recordModalOpen"
        class="drawer-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-record-title"
        @click.self="ledger.closeRecordModal()"
      >
        <div class="drawer-panel">
          <div class="drawer-header">
            <div>
              <h2 id="quick-record-title">记一笔</h2>
              <p>保存后立即同步至当月资产与流水</p>
            </div>
            <button
              type="button"
              class="icon-close"
              aria-label="关闭弹窗"
              @click="ledger.closeRecordModal()"
            >
              <Close theme="outline" size="17" :stroke-width="3.2" />
            </button>
          </div>

          <form class="drawer-form" @submit.prevent="submitRecord">
            <!-- 收支类型切换 -->
            <div class="type-tabs" role="tablist" aria-label="交易类型">
              <button
                v-for="tab in typeOptions"
                :key="tab.value"
                type="button"
                role="tab"
                class="type-tab"
                :class="[`type-tab--${tab.tone}`, { 'is-active': form.type === tab.value }]"
                :aria-selected="form.type === tab.value"
                @click="selectType(tab.value)"
              >
                {{ tab.label }}
              </button>
            </div>

            <!-- 金额输入区（数字颜色严格保持：支出#E8807B / 收入#6CDFB7 / 转账#6D59FE / 还款#4CA4FF） -->
            <label class="amount-box" :class="amountBoxClass">
              <span class="amount-box__label">交易金额 (CNY)</span>
              <div class="amount-box__input-row">
                <span class="amount-box__currency tnum">¥</span>
                <input
                  v-model="form.amountText"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  class="amount-box__input tnum"
                />
              </div>
            </label>

            <!-- 分类选择 -->
            <div class="field-group">
              <span class="field-label">分类</span>
              <div class="category-grid">
                <button
                  v-for="cat in filteredCategories"
                  :key="cat.name"
                  type="button"
                  class="cat-chip"
                  :class="{ 'is-active': form.category === cat.name }"
                  @click="selectCategory(cat)"
                >
                  <svg class="cat-chip__svg" aria-hidden="true">
                    <use :xlink:href="cat.icon" />
                  </svg>
                  <span>{{ cat.name }}</span>
                </button>
              </div>
            </div>

            <!-- 名称与账户 -->
            <div class="field-row">
              <label class="field-group">
                <span class="field-label">账单名称</span>
                <input
                  v-model.trim="form.name"
                  type="text"
                  maxlength="24"
                  required
                  placeholder="例如：午餐、地铁、薪资"
                  class="text-input"
                />
              </label>

              <label class="field-group">
                <span class="field-label">账户</span>
                <select v-model="form.account" class="text-input">
                  <option v-for="acc in ledger.accounts" :key="acc.id" :value="acc.name">
                    {{ acc.name }}
                  </option>
                </select>
              </label>
            </div>

            <!-- 日期与备注 -->
            <div class="field-row">
              <label class="field-group">
                <span class="field-label">日期</span>
                <input v-model="form.date" type="date" required class="text-input tnum" />
              </label>

              <label class="field-group">
                <span class="field-label">备注</span>
                <input
                  v-model.trim="form.remark"
                  type="text"
                  maxlength="40"
                  placeholder="补充地点或对象"
                  class="text-input"
                />
              </label>
            </div>

            <div class="drawer-footer">
              <button type="button" class="btn-secondary" @click="ledger.closeRecordModal()">
                取消
              </button>
              <button type="submit" class="btn-submit">保存账单</button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from "vue";
import { Close } from "@icon-park/vue-next";
import {
  categoryMetaList,
  useLedgerStore,
  type RecordType,
} from "@/store/ledger";

const ledger = useLedgerStore();

const typeOptions: { label: string; value: RecordType; tone: string }[] = [
  { label: "支出", value: 0, tone: "expense" },
  { label: "收入", value: 1, tone: "income" },
  { label: "转账", value: 2, tone: "transfer" },
  { label: "还款", value: 3, tone: "repay" },
];

const form = reactive({
  type: 0 as RecordType,
  amountText: "",
  category: "餐饮",
  icon: "#icon-canyin",
  name: "",
  account: "微信钱包",
  date: "2026-11-29",
  remark: "",
});

const filteredCategories = computed(() =>
  categoryMetaList.filter((item) => item.type === form.type)
);

const amountBoxClass = computed(() => {
  if (form.type === 0) return "amount-box--expense";
  if (form.type === 1) return "amount-box--income";
  if (form.type === 2) return "amount-box--transfer";
  return "amount-box--repay";
});

function selectType(type: RecordType) {
  form.type = type;
  const first = categoryMetaList.find((c) => c.type === type);
  if (first) {
    form.category = first.name;
    form.icon = first.icon;
  }
}

function selectCategory(cat: { name: string; icon: string }) {
  form.category = cat.name;
  form.icon = cat.icon;
  if (!form.name) {
    form.name = cat.name;
  }
}

watch(
  () => ledger.recordModalOpen,
  (open) => {
    if (!open) return;
    const preset = ledger.recordPreset;
    form.type = preset?.type ?? 0;
    const defaultCat = categoryMetaList.find((c) => c.type === form.type) || categoryMetaList[0];
    form.category = preset?.category ?? defaultCat.name;
    form.icon = preset?.icon ?? defaultCat.icon;
    form.name = preset?.name ?? "";
    form.amountText = preset?.amount ? String(preset.amount) : "";
    form.account = preset?.account ?? ledger.accounts[0]?.name ?? "微信钱包";
    form.date = ledger.selectedDate || "2026-11-29";
    form.remark = preset?.remark ?? "";
  }
);

function submitRecord() {
  const numericAmount = Number.parseFloat(form.amountText);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) return;

  ledger.addTransaction({
    type: form.type,
    amount: Number(numericAmount.toFixed(2)),
    category: form.category,
    icon: form.icon,
    name: form.name || form.category,
    account: form.account,
    date: form.date,
    remark: form.remark || `${form.account} · ${form.category}`,
  });

  ledger.closeRecordModal();
}
</script>

<style scoped lang="scss">
.drawer-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(20, 21, 24, 0.22);
  backdrop-filter: blur(4px);
  display: flex;
  justify-content: flex-end;
  z-index: 100;
}

.drawer-panel {
  width: 100%;
  max-width: 430px;
  height: 100%;
  background: var(--ht-surface);
  border-left: 1px solid var(--ht-line);
  display: flex;
  flex-direction: column;
  padding: 24px 26px;
  box-shadow: -16px 0 42px rgba(20, 21, 24, 0.08);
  overflow-y: auto;
}

.drawer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--ht-line);

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
    color: var(--ht-ink);
  }

  p {
    margin: 3px 0 0;
    font-size: 12.5px;
    color: var(--ht-ink-muted);
  }
}

.icon-close {
  width: 32px;
  height: 32px;
  border: 1px solid var(--ht-line);
  border-radius: 9px;
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }
}

.drawer-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-top: 20px;
  flex: 1;
}

.type-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
  padding: 4px;
  border-radius: 10px;
  background: var(--ht-surface-subtle);
}

.type-tab {
  height: 32px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--ht-ink-secondary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;

  &.is-active {
    background: var(--ht-surface);
    font-weight: 650;
    box-shadow: var(--ht-shadow-xs);
  }

  &--expense.is-active {
    color: var(--ht-money-expense);
  }

  &--income.is-active {
    color: var(--ht-money-income);
  }

  &--transfer.is-active {
    color: var(--ht-money-transfer);
  }

  &--repay.is-active {
    color: var(--ht-money-repay);
  }
}

.amount-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 18px;
  border-radius: 14px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  transition: border-color 0.16s ease;

  &--expense {
    border-color: rgba(232, 128, 123, 0.35);
    .amount-box__currency,
    .amount-box__input {
      color: var(--ht-money-expense);
    }
  }

  &--income {
    border-color: rgba(108, 223, 183, 0.45);
    .amount-box__currency,
    .amount-box__input {
      color: var(--ht-money-income);
    }
  }

  &--transfer {
    border-color: rgba(109, 89, 254, 0.35);
    .amount-box__currency,
    .amount-box__input {
      color: var(--ht-money-transfer);
    }
  }

  &--repay {
    border-color: rgba(76, 164, 255, 0.35);
    .amount-box__currency,
    .amount-box__input {
      color: var(--ht-money-repay);
    }
  }
}

.amount-box__label {
  font-size: 12px;
  color: var(--ht-ink-muted);
  font-weight: 500;
}

.amount-box__input-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.amount-box__currency {
  font-size: 24px;
  font-weight: 650;
}

.amount-box__input {
  width: 100%;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 34px;
  font-weight: 700;
  letter-spacing: -0.02em;

  &::placeholder {
    opacity: 0.35;
  }
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.field-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ht-ink-secondary);
}

.category-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.cat-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 10px 6px;
  border-radius: 10px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }

  &.is-active {
    border-color: var(--ht-accent-border);
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
    font-weight: 600;
  }
}

.cat-chip__svg {
  width: 22px;
  height: 22px;
}

.field-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.text-input {
  height: 38px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink);
  font-size: 13px;
  outline: none;
  width: 100%;

  &:focus {
    border-color: var(--ht-line-strong);
    box-shadow: 0 0 0 3px rgba(20, 21, 24, 0.05);
  }
}

.drawer-footer {
  margin-top: auto;
  padding-top: 18px;
  border-top: 1px solid var(--ht-line);
  display: grid;
  grid-template-columns: 1fr 1.6fr;
  gap: 10px;
}

.btn-secondary {
  height: 40px;
  border-radius: 10px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }
}

.btn-submit {
  height: 40px;
  border-radius: 10px;
  border: 0;
  background: var(--ht-accent);
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: var(--ht-accent-hover);
  }
}

.drawer-fade-enter-active,
.drawer-fade-leave-active {
  transition: opacity 0.2s ease;

  .drawer-panel {
    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  }
}

.drawer-fade-enter-from,
.drawer-fade-leave-to {
  opacity: 0;

  .drawer-panel {
    transform: translateX(100%);
  }
}
</style>
