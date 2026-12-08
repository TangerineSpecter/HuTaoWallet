<template>
  <img v-if="brandImage" class="account-brand-image" :src="brandImage" alt="" />
  <component
    :is="typeIcon"
    v-else-if="typeIcon"
    class="account-type-icon"
    theme="outline"
    size="100%"
    :stroke-width="3.5"
    aria-hidden="true"
  />
  <svg v-else aria-hidden="true">
    <use :href="icon" />
  </svg>
</template>

<script lang="ts">
import {
  BankCard, BuildingFour, ChartStock, CooperativeHandshake, Crown, Deposit, Diamond, Funds, Gift,
  IdCardH, PaperMoney, PaperMoneyTwo, People, Shield, Subway, TransactionOrder, WalletOne,
} from "@icon-park/vue-next";

// Brand filenames reuse the icon IDs stored on accounts.
const brandFiles = import.meta.glob<string>("@/assets/icon/accountBrands/*.{png,svg}", {
  eager: true,
  import: "default",
});
const brandImages = new Map(Object.entries(brandFiles).map(([path, url]) => [
  `#${path.slice(path.lastIndexOf("/") + 1, path.lastIndexOf("."))}`,
  url,
]));

const typeIcons = new Map([
  ["#acc-wallet", WalletOne],
  ["#acc-cash", PaperMoney],
  ["#acc-creditcard", BankCard],
  ["#icon-duizhangdan", TransactionOrder],
  ["#acc-fund", Funds],
  ["#acc-gold", Diamond],
  ["#acc-deposit", Deposit],
  ["#acc-broker", ChartStock],
  ["#acc-metrocard", Subway],
  ["#acc-campuscard", IdCardH],
  ["#acc-giftcard", Gift],
  ["#acc-vipcard", Crown],
  ["#acc-person", People],
  ["#acc-deposit-shield", Shield],
  ["#acc-reimburse", PaperMoneyTwo],
  ["#acc-handshake", CooperativeHandshake],
  ["#acc-company", BuildingFour],
  // Older account records used these icons from the transaction library.
  ["#icon-chongqianbao", WalletOne],
  ["#icon-chuzuche", Subway],
  ["#icon-canyin", IdCardH],
]);
</script>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ icon: string }>();
const brandImage = computed(() => brandImages.get(props.icon));
const typeIcon = computed(() => typeIcons.get(props.icon));
</script>

<style scoped lang="scss">
.account-brand-image {
  display: block;
  object-fit: contain;
  border-radius: 4px;
}

.account-type-icon {
  display: inline-grid;
  place-items: center;
  flex: none;
  color: var(--ht-ink-secondary);

  :deep(svg) {
    display: block;
  }
}
</style>
