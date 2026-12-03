<script setup lang="ts">
import { onMounted, onUnmounted } from "vue";
import { isMockMode } from "@/mock";
import { useLedgerStore } from "@/store/ledger";

const ledger = useLedgerStore();
let ratePoll: number | undefined;

onMounted(() => {
  if (isMockMode) return;
  void ledger.loadWallet();
  ratePoll = window.setInterval(ledger.readMarketRates, 60_000);
});

onUnmounted(() => window.clearInterval(ratePoll));

function recoverWallet() {
  if (!ledger.walletReady || ledger.walletConflict) void ledger.loadWallet();
  else void ledger.saveWallet();
}
</script>

<template>
  <div v-if="ledger.walletError || !ledger.walletReady" class="wallet-connection" role="status">
    <span>{{ ledger.walletError || "正在读取账本…" }}</span>
    <button v-if="ledger.walletError" type="button" class="ht-btn" @click="recoverWallet">
      {{ ledger.walletConflict ? "载入最新数据" : "重试" }}
    </button>
  </div>
  <router-view v-if="ledger.walletReady" :inert="ledger.walletConflict || undefined" />
</template>

<style scoped>
.wallet-connection {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  justify-content: center;
  padding: 0.75rem 1rem;
  background: var(--ht-surface-subtle);
  color: var(--ht-ink);
}
</style>
