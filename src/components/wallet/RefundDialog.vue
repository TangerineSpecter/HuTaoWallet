<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import WalletChoice from "@/components/wallet/WalletChoice.vue";
import WalletDateField from "@/components/wallet/WalletDateField.vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import { evaluateAmountExpression } from "@/utils/mathExpression";
import { useLedgerStore, type LedgerTransaction } from "@/store/ledger";

const props = defineProps<{
  transaction: LedgerTransaction | null;
}>();

const emit = defineEmits<{
  (event: "dismiss"): void;
  (event: "saved"): void;
}>();

const ledger = useLedgerStore();
const error = ref("");
const form = reactive({
  accountName: "",
  amountText: "",
  date: ledger.today,
  remark: "",
});

const remarkPresets = ["退货退款", "部分退款", "活动返现", "差价退还"];

const accountChoices = computed(() =>
  (["资金账户", "信用账户", "充值账户", "理财账户", "应收应付"] as const).flatMap((group) =>
    [...ledger.accounts, ...ledger.debtAccounts]
      .filter((acc) => acc.category === group)
      .map((acc) => ({
        value: acc.name,
        label: `${acc.name} · ${acc.currency}`,
        icon: acc.path,
        group,
      }))
  )
);

const alreadyRefunded = computed(() =>
  props.transaction ? ledger.getRefundedAmount(props.transaction) : 0
);

const remainingRefundable = computed(() => {
  if (!props.transaction) return 0;
  return Math.max(0, Number((props.transaction.amount - alreadyRefunded.value).toFixed(2)));
});

const targetCurrency = computed(() =>
  form.accountName ? ledger.getAccountCurrency(form.accountName) : ledger.baseCurrency
);

const evaluated = computed(() => evaluateAmountExpression(form.amountText));

watch(
  () => props.transaction,
  (tx) => {
    error.value = "";
    if (!tx) return;
    const exists = [...ledger.accounts, ...ledger.debtAccounts].some((a) => a.name === tx.account);
    form.accountName = exists ? tx.account : accountChoices.value[0]?.value ?? "";
    const defaultAmt = remainingRefundable.value > 0 ? remainingRefundable.value : tx.amount;
    const srcCur = tx.currency ?? "CNY";
    const dstCur = form.accountName ? ledger.getAccountCurrency(form.accountName) : srcCur;
    const converted = srcCur === dstCur ? defaultAmt : ledger.convertAmount(defaultAmt, srcCur, dstCur);
    form.amountText = Number.isFinite(converted) && converted > 0 ? String(Number(converted.toFixed(2))) : "";
    form.date = ledger.today;
    form.remark = "";
  },
  { immediate: true }
);

function resolveAmountOnBlur() {
  if (evaluated.value.valid && evaluated.value.hasOperator) {
    form.amountText = String(evaluated.value.value);
  }
}

function submitRefund() {
  if (!props.transaction) return;
  error.value = "";
  if (!form.accountName) {
    error.value = "请选择退款退回账户。";
    return;
  }
  if (!evaluated.value.valid) {
    error.value = "请输入有效的退款金额（支持简单算式如 120-20）。";
    return;
  }
  const ok = ledger.recordRefund(props.transaction.id, {
    accountName: form.accountName,
    amount: evaluated.value.value,
    date: form.date || ledger.today,
    remark: form.remark,
  });
  if (!ok) {
    error.value = "无法记录退款，请检查目标账户和可用汇率。";
    return;
  }
  emit("saved");
  emit("dismiss");
}
</script>

<template>
  <WalletDialog v-if="transaction" title="记录退款 / 返现" @dismiss="emit('dismiss')">
    <form class="wallet-fields" @submit.prevent="submitRefund">
      <div class="refund-summary">
        <div class="refund-summary__row">
          <span class="refund-summary__label">原支出账单</span>
          <strong>{{ transaction.name }}</strong>
        </div>
        <div class="refund-summary__row tnum">
          <span class="refund-summary__label">原支出金额</span>
          <span class="refund-summary__expense">
            -{{ ledger.formatCurrency(transaction.amount, transaction.currency || "CNY", { bypassPrivacy: true }) }}
          </span>
        </div>
        <div v-if="alreadyRefunded > 0" class="refund-summary__row tnum">
          <span class="refund-summary__label">此前已退</span>
          <span class="refund-summary__income">
            +{{ ledger.formatCurrency(alreadyRefunded, transaction.currency || "CNY", { bypassPrivacy: true }) }}
            （剩余可退 {{ ledger.formatCurrency(remainingRefundable, transaction.currency || "CNY", { bypassPrivacy: true }) }}）
          </span>
        </div>
      </div>

      <WalletChoice
        v-model="form.accountName"
        label="退款退回账户"
        :choices="accountChoices"
        account-icons
      />

      <label>
        <span>
          退款金额（{{ targetCurrency }}）
          <small v-if="evaluated.hasOperator && evaluated.valid" class="calc-preview tnum">
            = {{ ledger.formatCurrency(evaluated.value, targetCurrency, { bypassPrivacy: true }) }}
          </small>
        </span>
        <input
          v-model="form.amountText"
          type="text"
          inputmode="decimal"
          class="tnum"
          placeholder="默认全额，可改部分退款或返现金额"
          @blur="resolveAmountOnBlur"
        />
      </label>

      <WalletDateField v-model="form.date" label="退款日期" />

      <div class="refund-presets">
        <span class="refund-presets__label">快捷备注</span>
        <div class="refund-presets__chips">
          <button
            v-for="item in remarkPresets"
            :key="item"
            type="button"
            class="preset-chip"
            :class="{ 'is-active': form.remark === item }"
            @click="form.remark = item"
          >
            {{ item }}
          </button>
        </div>
      </div>

      <label>
        备注
        <input v-model.trim="form.remark" type="text" maxlength="80" placeholder="例如：七天无理由退货、好评返现" />
      </label>

      <p class="wallet-dialog-note">
        确认后将在所选账户生成一笔退款收入明细，并同步增加账户余额（退回信用账户将自动冲减待还欠款）。
      </p>
      <p v-if="error" class="wallet-dialog-error" role="alert">{{ error }}</p>

      <div class="wallet-dialog-actions">
        <button type="button" class="ht-btn" @click="emit('dismiss')">取消</button>
        <button type="submit" class="ht-btn wallet-primary">确认记录退款</button>
      </div>
    </form>
  </WalletDialog>
</template>

<style scoped lang="scss">
.refund-summary {
  display: grid;
  gap: 6px;
  padding: 11px 12px;
  border-radius: 11px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  font-size: 13px;
}

.refund-summary__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.refund-summary__label {
  color: var(--ht-ink-secondary);
}

.refund-summary__expense {
  color: var(--ht-money-expense);
  font-weight: 600;
}

.refund-summary__income {
  color: var(--ht-money-income-ink);
  font-weight: 600;
}

.calc-preview {
  margin-left: 6px;
  color: var(--ht-money-income-ink);
  font-weight: 600;
}

.refund-presets {
  display: grid;
  gap: 6px;
}

.refund-presets__label {
  font-size: 12px;
  color: var(--ht-ink-secondary);
}

.refund-presets__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.preset-chip {
  height: 26px;
  padding: 0 10px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 12px;
  cursor: pointer;

  &:hover {
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
  }

  &.is-active {
    border-color: rgba(108, 223, 183, 0.55);
    background: var(--ht-money-income-bg);
    color: var(--ht-money-income-ink);
    font-weight: 600;
  }
}
</style>
