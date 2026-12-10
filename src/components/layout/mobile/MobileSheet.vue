<template>
  <Teleport to="body">
    <Transition name="m-sheet">
      <div v-if="open" class="m-sheet__backdrop" @click.self="emit('close')">
        <div
          ref="sheetEl"
          class="m-sheet"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
        >
          <span class="m-sheet__handle" aria-hidden="true" />
          <p v-if="title" class="m-sheet__title">{{ title }}</p>
          <div class="m-sheet__body">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from "vue";

const props = defineProps<{
  open: boolean;
  title?: string;
}>();

const emit = defineEmits<{ (event: "close"): void }>();

const sheetEl = ref<HTMLElement | null>(null);
let previousOverflow = "";
let restoreTarget: HTMLElement | null = null;
let locked = false;

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") emit("close");
}

function unlockScroll() {
  if (!locked) return;
  document.body.style.overflow = previousOverflow;
  document.removeEventListener("keydown", onKeydown);
  locked = false;
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      restoreTarget = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      document.addEventListener("keydown", onKeydown);
      locked = true;
      await nextTick();
      sheetEl.value?.focus();
      return;
    }
    unlockScroll();
    restoreTarget?.focus?.();
    restoreTarget = null;
  }
);

onUnmounted(() => {
  unlockScroll();
});
</script>

<style scoped lang="scss">
.m-sheet__backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;
  background: rgba(20, 21, 24, 0.28);
  backdrop-filter: blur(4px);
}

.m-sheet {
  width: 100%;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  padding: 8px 16px calc(16px + env(safe-area-inset-bottom));
  border-radius: 20px 20px 0 0;
  background: var(--ht-surface);
  box-shadow: var(--ht-shadow-float);

  &:focus {
    outline: none;
  }
}

.m-sheet__handle {
  width: 36px;
  height: 4px;
  margin: 0 auto 10px;
  border-radius: 999px;
  background: var(--ht-line-strong);
  flex: none;
}

.m-sheet__title {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 650;
  color: var(--ht-ink);
}

.m-sheet__body {
  min-height: 0;
  overflow-y: auto;

  :deep(.i-icon) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    line-height: 0;
  }
}

.m-sheet-enter-active,
.m-sheet-leave-active {
  transition: opacity 0.18s ease;

  .m-sheet {
    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  }
}

.m-sheet-enter-from,
.m-sheet-leave-to {
  opacity: 0;

  .m-sheet {
    transform: translateY(24px);
  }
}
</style>
