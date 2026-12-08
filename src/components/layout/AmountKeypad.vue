<template>
  <div class="amount-keypad" role="group" aria-label="计算器数字键盘">
    <button
      type="button"
      class="keypad-btn keypad-btn--util"
      aria-label="清空金额"
      @mousedown.prevent
      @click="emit('clear')"
    >
      C
    </button>
    <button
      type="button"
      class="keypad-btn keypad-btn--op tnum"
      aria-label="除"
      @mousedown.prevent
      @click="emit('input', '÷')"
    >
      ÷
    </button>
    <button
      type="button"
      class="keypad-btn keypad-btn--op tnum"
      aria-label="乘"
      @mousedown.prevent
      @click="emit('input', '×')"
    >
      ×
    </button>
    <button
      type="button"
      class="keypad-btn keypad-btn--util"
      aria-label="退格删除"
      @mousedown.prevent
      @click="emit('backspace')"
    >
      <DeleteKey theme="outline" size="16" :stroke-width="3" />
    </button>

    <button
      v-for="digit in ['7', '8', '9']"
      :key="digit"
      type="button"
      class="keypad-btn tnum"
      @mousedown.prevent
      @click="emit('input', digit)"
    >
      {{ digit }}
    </button>
    <button
      type="button"
      class="keypad-btn keypad-btn--op tnum"
      aria-label="减"
      @mousedown.prevent
      @click="emit('input', '-')"
    >
      −
    </button>

    <button
      v-for="digit in ['4', '5', '6']"
      :key="digit"
      type="button"
      class="keypad-btn tnum"
      @mousedown.prevent
      @click="emit('input', digit)"
    >
      {{ digit }}
    </button>
    <button
      type="button"
      class="keypad-btn keypad-btn--op tnum"
      aria-label="加"
      @mousedown.prevent
      @click="emit('input', '+')"
    >
      +
    </button>

    <button
      v-for="digit in ['1', '2', '3']"
      :key="digit"
      type="button"
      class="keypad-btn tnum"
      @mousedown.prevent
      @click="emit('input', digit)"
    >
      {{ digit }}
    </button>
    <button
      type="button"
      class="keypad-btn keypad-btn--action tnum"
      :class="{ 'is-eval': hasOperator }"
      :disabled="!hasOperator && (!canConfirm || saving)"
      :aria-label="hasOperator ? '计算算式结果' : '保存账单'"
      @mousedown.prevent
      @click="hasOperator ? emit('evaluate') : emit('confirm')"
    >
      <template v-if="hasOperator">=</template>
      <template v-else>{{ saving ? "保存中" : "保存" }}</template>
    </button>

    <button
      type="button"
      class="keypad-btn tnum"
      aria-label="输入双零"
      @mousedown.prevent
      @click="emit('input', '00')"
    >
      00
    </button>
    <button
      type="button"
      class="keypad-btn tnum"
      @mousedown.prevent
      @click="emit('input', '0')"
    >
      0
    </button>
    <button
      type="button"
      class="keypad-btn tnum"
      aria-label="小数点"
      @mousedown.prevent
      @click="emit('input', '.')"
    >
      .
    </button>
  </div>
</template>

<script setup lang="ts">
import { DeleteKey } from "@icon-park/vue-next";

defineProps<{
  hasOperator: boolean;
  canConfirm: boolean;
  saving?: boolean;
}>();

const emit = defineEmits<{
  (e: "input", token: string): void;
  (e: "backspace"): void;
  (e: "clear"): void;
  (e: "evaluate"): void;
  (e: "confirm"): void;
}>();
</script>

<style scoped lang="scss">
.amount-keypad {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding-top: 10px;
  margin-top: 4px;
  border-top: 1px solid var(--ht-line);
  user-select: none;
}

.keypad-btn {
  height: 36px;
  border-radius: 9px;
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink);
  font-size: 15px;
  font-weight: 650;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  transition: background 0.12s ease, border-color 0.12s ease, transform 0.08s ease, color 0.12s ease;

  &:hover:not(:disabled) {
    background: var(--ht-surface-subtle);
    border-color: var(--ht-line-strong);
  }

  &:active:not(:disabled) {
    transform: scale(0.96);
    background: var(--ht-surface-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--modal-tone);
    outline-offset: 1px;
  }

  &--util {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink-secondary);
    font-size: 13.5px;
    font-weight: 600;

    &:hover:not(:disabled) {
      background: var(--ht-surface-hover);
      color: var(--ht-ink);
    }
  }

  &--op {
    background: var(--ht-surface-subtle);
    color: var(--modal-tone-text);
    font-size: 17px;
    font-weight: 650;

    &:hover:not(:disabled) {
      background: var(--modal-tone-bg);
      border-color: var(--modal-tone-border);
    }
  }

  &--action {
    grid-column: 4;
    grid-row: 4 / span 2;
    height: auto;
    border-color: var(--modal-tone);
    background: var(--modal-tone);
    color: var(--modal-tone-btn-ink);
    font-size: 14px;
    font-weight: 700;

    &.is-eval {
      font-size: 20px;
    }

    &:hover:not(:disabled) {
      background: var(--modal-tone);
      border-color: var(--modal-tone);
      filter: brightness(0.94);
    }

    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  }
}

@media (max-width: 520px) {
  .keypad-btn {
    height: 40px;
    font-size: 16px;
  }
}
</style>
