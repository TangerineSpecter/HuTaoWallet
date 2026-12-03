<script setup lang="ts">
import AccountIcon from "@/components/wallet/AccountIcon.vue";
import { Check, Down } from "@icon-park/vue-next";
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";

interface Choice { value: string; label: string; icon?: string; group?: string }

const props = defineProps<{ label: string; modelValue: string; choices: Choice[]; up?: boolean; accountIcons?: boolean; inline?: boolean }>();
const emit = defineEmits<{ (event: "update:modelValue", value: string): void }>();
const root = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const open = ref(false);
const selected = computed(() => props.choices.find(choice => choice.value === props.modelValue));

function closeOutside(event: Event) {
  if (event.target instanceof Node && !root.value?.contains(event.target)) open.value = false;
}
onMounted(() => {
  document.addEventListener("pointerdown", closeOutside);
  document.addEventListener("focusin", closeOutside);
});
onUnmounted(() => {
  document.removeEventListener("pointerdown", closeOutside);
  document.removeEventListener("focusin", closeOutside);
});

async function toggle() {
  open.value = !open.value;
  if (open.value) {
    await nextTick();
    const selectedOption = root.value?.querySelector<HTMLButtonElement>('[aria-selected="true"]');
    (selectedOption ?? root.value?.querySelector<HTMLButtonElement>(".choice-option"))?.focus();
  }
}

function dismiss() {
  open.value = false;
  trigger.value?.focus();
}

function escape(event: KeyboardEvent) {
  if (!open.value) return;
  event.preventDefault();
  event.stopPropagation();
  dismiss();
}

function move(event: KeyboardEvent, offset: number) {
  if (!open.value) {
    void toggle();
    return;
  }
  const options = Array.from(root.value?.querySelectorAll<HTMLButtonElement>(".choice-option") ?? []);
  const index = options.indexOf(event.target as HTMLButtonElement);
  options[(index + offset + options.length) % options.length]?.focus();
}
</script>

<template>
  <div ref="root" class="choice" @keydown.esc="escape" @keydown.down.prevent="move($event, 1)" @keydown.up.prevent="move($event, -1)">
    <span class="choice-label">{{ label }}</span>
    <button ref="trigger" type="button" class="choice-trigger" :class="{ 'is-open': open }"
      :aria-label="`${label}，${selected?.label || '请选择'}`" :aria-expanded="open" aria-haspopup="listbox"
      :disabled="!choices.length" @click="toggle">
      <AccountIcon v-if="accountIcons && selected?.icon" :icon="selected.icon" class="choice-icon" />
      <svg v-else-if="selected?.icon" class="choice-icon" aria-hidden="true"><use :href="selected.icon" /></svg>
      <span class="choice-value">{{ selected?.label || "请选择" }}</span>
      <Down class="chevron" size="14" aria-hidden="true" />
    </button>
    <Transition name="picker-pop">
      <div v-if="open" class="choice-menu" :class="{ 'choice-menu--up': up, 'choice-menu--inline': inline }" role="listbox" :aria-label="label">
        <template v-for="(item, index) in choices" :key="item.value">
          <div v-if="item.group && item.group !== choices[index - 1]?.group" class="choice-group" role="presentation">{{ item.group }}</div>
          <button type="button" class="choice-option" role="option" :aria-selected="item.value === modelValue"
            @click="emit('update:modelValue', item.value); dismiss()">
            <AccountIcon v-if="accountIcons && item.icon" :icon="item.icon" class="choice-icon" />
            <svg v-else-if="item.icon" class="choice-icon" aria-hidden="true"><use :href="item.icon" /></svg>
            <span class="choice-value">{{ item.label }}</span>
            <Check v-if="item.value === modelValue" size="14" aria-hidden="true" />
          </button>
        </template>
      </div>
    </Transition>
  </div>
</template>

<style scoped lang="scss">
.choice { position: relative; min-width: 0; display: grid; gap: 5px; font-size: 13px; }
.choice-trigger, .choice-option {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  min-height: 36px;
  text-align: left;
  color: var(--ht-ink);
  font: inherit;
  cursor: pointer;
}
.choice-trigger {
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  border-radius: 9px;
  padding: 0 9px;
}
.choice-trigger:focus-visible, .choice-trigger.is-open {
  outline: none;
  border-color: var(--ht-accent);
  box-shadow: 0 0 0 3px var(--ht-surface-subtle);
}
.choice-trigger:disabled { cursor: default; color: var(--ht-ink-muted); }
.choice-value {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.choice-icon { width: 16px; height: 16px; flex: none; }
.chevron { flex: none; transition: transform 160ms; }
.is-open .chevron { transform: rotate(180deg); }
.choice-menu {
  position: absolute;
  z-index: 3;
  top: calc(100% + 5px);
  inset-inline: 0;
  max-height: 220px;
  overflow: auto;
  padding: 6px;
  border: 1px solid var(--ht-line);
  border-radius: 12px;
  background: var(--ht-surface);
  box-shadow: var(--ht-shadow-float);
}
.choice-menu--up { top: auto; bottom: 43px; }
.choice-menu--inline { position: static; max-height: min(220px, 28dvh); }
.choice-option { border: 0; border-radius: 8px; background: transparent; padding: 7px 9px; }
.choice-option:hover, .choice-option:focus, .choice-option[aria-selected="true"] { background: var(--ht-surface-subtle); }
.choice-group { padding: 6px 9px; color: var(--ht-ink-secondary); }
.picker-pop-enter-active, .picker-pop-leave-active { transition: transform 150ms, opacity 150ms; }
.picker-pop-enter-from, .picker-pop-leave-to { transform: translateY(4px) scale(0.98); opacity: 0; }
</style>
