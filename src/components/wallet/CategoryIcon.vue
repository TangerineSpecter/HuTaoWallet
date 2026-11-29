<script setup lang="ts">
import { computed, onMounted } from "vue";
import { ensureCategorySpriteMounted } from "@/components/wallet/categoryIcons";
import { MONEY_COLORS } from "@/styles/moneyColors";

const props = withDefaults(
  defineProps<{
    icon: string;
    tone?: "neutral" | "expense" | "income" | "transfer" | "repay";
    size?: number;
  }>(),
  {
    tone: "neutral",
    size: 18,
  }
);

onMounted(() => {
  ensureCategorySpriteMounted();
});

const isCustomMono = computed(() => props.icon.startsWith("#cat-"));

const toneColorMap: Record<NonNullable<typeof props.tone>, string> = {
  neutral: MONEY_COLORS.neutralIcon,
  expense: MONEY_COLORS.expense,
  income: MONEY_COLORS.income,
  transfer: MONEY_COLORS.transfer,
  repay: MONEY_COLORS.repay,
};

const svgStyle = computed(() => {
  const px = `${props.size}px`;
  if (isCustomMono.value) {
    return {
      width: px,
      height: px,
      color: toneColorMap[props.tone],
    };
  }
  return {
    width: px,
    height: px,
    filter: `url(#cat-tone-${props.tone})`,
  };
});
</script>

<template>
  <svg class="cat-icon-svg" :style="svgStyle" aria-hidden="true">
    <use :xlink:href="icon" />
  </svg>
</template>

<style scoped lang="scss">
.cat-icon-svg {
  display: inline-block;
  flex: none;
}
</style>
