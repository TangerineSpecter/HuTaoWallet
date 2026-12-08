<script setup lang="ts">
import { onMounted, ref } from "vue";

defineProps<{ title: string; busy?: boolean }>();
const emit = defineEmits<{ (event: "dismiss"): void }>();
const dialog = ref<HTMLDialogElement>();

onMounted(() => dialog.value?.showModal());
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="wallet-dialog"
      :aria-label="title"
      @cancel.prevent="!busy && emit('dismiss')"
      @click.self="!busy && emit('dismiss')"
    >
      <div class="wallet-dialog__body">
        <h2>{{ title }}</h2>
        <slot />
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped lang="scss">
.wallet-dialog {
  width: min(472px, calc(100vw - 28px));
  max-height: calc(100dvh - 28px);
  padding: 0;
  border: 1px solid var(--ht-line);
  border-radius: 20px;
  background: var(--ht-surface);
  color: var(--ht-ink);
  box-shadow: var(--ht-shadow-float);
}

.wallet-dialog::backdrop {
  background: rgba(20, 21, 24, 0.28);
  backdrop-filter: blur(6px);
}

.wallet-dialog__body {
  padding: clamp(16px, 5vw, 24px);
}

h2 {
  margin: 0 0 16px;
  font-size: 18px;
}

.wallet-dialog :deep(form),
.wallet-dialog :deep(.wallet-fields) {
  display: grid;
  gap: 12px;
}

.wallet-dialog :deep(.wallet-field),
.wallet-dialog :deep(.wallet-fields > label) {
  display: grid;
  gap: 5px;
  min-width: 0;
  font-size: 13px;
  color: var(--ht-ink-secondary);
}

.wallet-dialog :deep(.wallet-field input),
.wallet-dialog :deep(.wallet-fields > label input:not([type="checkbox"]):not([type="radio"])) {
  box-sizing: border-box;
  width: 100%;
  min-height: 36px;
  padding: 6px 10px;
  border: 1px solid var(--ht-line);
  border-radius: 9px;
  font: inherit;
  font-size: 13.5px;
  background: var(--ht-surface);
  color: var(--ht-ink);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:focus {
    outline: none;
    border-color: var(--ht-accent);
    box-shadow: 0 0 0 3px rgba(225, 76, 46, 0.12);
  }
}

.wallet-dialog :deep(input::-webkit-inner-spin-button) {
  appearance: none;
}

.wallet-dialog :deep(input[type="number"]) {
  appearance: textfield;
}

.wallet-dialog :deep(.wallet-dialog-actions) {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 6px;
}

.wallet-dialog :deep(.wallet-dialog-actions button) {
  min-height: 36px;
}

.wallet-dialog :deep(.wallet-dialog-actions .wallet-primary) {
  background: var(--ht-ink);
  border-color: var(--ht-ink);
  color: var(--ht-surface);
}

.wallet-dialog :deep(.wallet-dialog-note) {
  margin: 0;
  color: var(--ht-ink-secondary);
  font-size: 13px;
  line-height: 1.55;
}

.wallet-dialog :deep(.wallet-dialog-error) {
  margin: 0;
  color: #99372f;
  font-size: 13px;
}
</style>
