<script setup lang="ts">
import { onMounted, onUnmounted, watchEffect } from "vue";
import { isMockMode } from "@/mock";
import { useLedgerStore } from "@/store/ledger";

const ledger = useLedgerStore();
let walletPoll: number | undefined;
let ratePoll: number | undefined;

onMounted(() => {
  if (!isMockMode) void ledger.loadWallet();
  walletPoll = window.setInterval(ledger.refreshScheduledWallet, 15_000);
  if (!isMockMode) {
    ratePoll = window.setInterval(ledger.readMarketRates, 60_000);
    window.addEventListener("focus", ledger.refreshScheduledWallet);
  }
});

onUnmounted(() => {
  window.clearInterval(walletPoll);
  window.clearInterval(ratePoll);
  window.removeEventListener("focus", ledger.refreshScheduledWallet);
});

watchEffect(() => {
  if (isMockMode || !ledger.walletReady || !ledger.desktopReminders || !("Notification" in window) ||
    Notification.permission !== "granted") return;

  const storageKey = "hutao-reminders-delivered";
  try {
    const stored = localStorage.getItem(storageKey);
    const delivered = new Set<string>(stored ? JSON.parse(stored) : []);
    const due = ledger.currentReminders.filter(item => !item.paid && (item.creditAccount || item.ruleId));
    const pending = due.filter(item => !delivered.has(`${item.id}/${item.dueLabel}`));
    if (!pending.length) return;

    new Notification("胡桃钱包 · 账单到期提醒", {
      body: pending.length === 1 ? `${pending[0].bank} · ${pending[0].urgencyText}`
        : `有 ${pending.length} 笔账单需要处理，打开首页查看。`,
      tag: "hutao-bill-reminder",
    });
    for (const item of pending) delivered.add(`${item.id}/${item.dueLabel}`);
    localStorage.setItem(storageKey, JSON.stringify([...delivered].slice(-1000)));
  } catch {
    // The in-app list remains available if this browser prevents notifications or local storage.
  }
});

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
