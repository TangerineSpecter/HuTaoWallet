<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { Left, Right, Calendar } from "@icon-park/vue-next";
import { monthlyDueDate, shiftMonth } from "../../../server/src/walletSchedule";
import { walletToday } from "@/utils/walletDate";

const props = defineProps<{ modelValue: string; label: string; max?: string; end?: boolean }>();
const emit = defineEmits<{ (event: "update:modelValue", value: string): void }>();
const root = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const opened = ref(false);
const month = ref(walletToday().slice(0, 7));
const dates = computed(() => {
  const weekday = new Date(`${month.value}-01T00:00:00Z`).getUTCDay();
  const count = Number(monthlyDueDate(month.value, 31).slice(-2));
  return [
    ...Array<string>((weekday + 6) % 7).fill(""),
    ...Array.from({ length: count }, (_, index) => monthlyDueDate(month.value, index + 1)),
  ];
});

function outside(event: Event) {
  if (event.target instanceof Node && !root.value?.contains(event.target)) opened.value = false;
}
function outsideFocus(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && !root.value?.contains(event.relatedTarget)) opened.value = false;
}
onMounted(() => document.addEventListener("pointerdown", outside));
onUnmounted(() => document.removeEventListener("pointerdown", outside));

function toggle() {
  opened.value = !opened.value;
  if (opened.value) month.value = (props.modelValue || props.max || walletToday()).slice(0, 7);
}

function close() {
  opened.value = false;
  trigger.value?.focus();
}

function choose(date: string) {
  emit("update:modelValue", date);
  close();
}

function escape(event: KeyboardEvent) {
  if (!opened.value) return;
  event.preventDefault();
  event.stopPropagation();
  close();
}
</script>

<template>
  <div ref="root" class="wallet-date" @keydown.esc="escape" @focusout="outsideFocus">
    <span>{{ label }}</span>
    <button ref="trigger" type="button" class="date-trigger tnum" :aria-label="`${label}，${modelValue || '未选择'}`"
      :aria-expanded="opened" aria-haspopup="dialog" @click="toggle">
      {{ modelValue || "选择日期" }}<Calendar size="14" aria-hidden="true" />
    </button>
    <div v-if="opened" class="date-popup" :class="{ 'date-popup--end': end }" role="dialog" :aria-label="label">
      <div class="date-nav">
        <button type="button" aria-label="上个月" :disabled="month <= '1900-01'" @click="month = shiftMonth(month, -1)"><Left size="14" /></button>
        <span class="tnum" aria-live="polite">{{ month }}</span>
        <button type="button" aria-label="下个月" :disabled="month >= (max?.slice(0, 7) || '9999-12')" @click="month = shiftMonth(month, 1)"><Right size="14" /></button>
      </div>
      <div class="date-grid">
        <span v-for="day in ['一', '二', '三', '四', '五', '六', '日']" :key="day" aria-hidden="true">{{ day }}</span>
        <template v-for="(date, index) in dates" :key="date || index">
          <button v-if="date" type="button" class="tnum" :aria-label="date" :aria-pressed="date === modelValue"
            :disabled="Boolean(max && date > max)" @click="choose(date)">{{ Number(date.slice(-2)) }}</button>
          <span v-else aria-hidden="true" />
        </template>
      </div>
      <button v-if="modelValue" type="button" class="date-clear" @click="choose('')">清除日期</button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.wallet-date { position: relative; display: grid; gap: 5px; min-width: 0; font-size: 13px; }
.wallet-date button { font: inherit; color: var(--ht-ink); cursor: pointer; }
.wallet-date button:disabled { cursor: default; opacity: .42; }
.date-trigger { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 36px; padding: 0 9px; border: 1px solid var(--ht-line); border-radius: 9px; background: var(--ht-surface); }
.date-popup { position: absolute; z-index: 12; inset: calc(100% + 6px) auto auto 0; width: min(250px, calc(100vw - 58px)); padding: 8px; background: var(--ht-surface); border: 1px solid var(--ht-line); border-radius: 12px; box-shadow: var(--ht-shadow-float); }

.date-popup--end { inset-inline: auto 0; }
.date-nav, .date-grid { display: grid; align-items: center; text-align: center; gap: 2px; }
.date-nav { grid-template-columns: 32px 1fr 32px; margin-bottom: 5px; }
.date-grid { grid-template-columns: repeat(7, 1fr); }
.date-popup button { min-height: 30px; border: 0; border-radius: 7px; background: transparent; }
.date-popup button:hover:not(:disabled) { background: var(--ht-surface-hover); }
.date-grid button[aria-pressed="true"] { background: var(--ht-ink); color: var(--ht-surface); }
.date-popup .date-clear { width: 100%; margin-top: 5px; }
</style>
