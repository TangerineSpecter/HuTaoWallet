<script setup lang="ts">
import { computed, ref } from "vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import WalletArchives from "@/views/setting/WalletArchives.vue";
import { isMockMode } from "@/mock";
import { useLedgerStore } from "@/store/ledger";

const ledger = useLedgerStore();
const pending = ref<Awaited<ReturnType<typeof ledger.readBackup>> | null>(null);
const archiveRefresh = ref(0);
const importing = ref(false);
const notice = ref("");
const fileError = ref("");
const restoreError = ref("");
const busy = computed(() => importing.value || ledger.savingWallet || ledger.resettingWallet);

function downloadBackup() {
  const file = ledger.createBackup();
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `hutaowallet-${ledger.today}.json`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  notice.value = "已导出账本备份。";
  fileError.value = "";
}

async function chooseBackup(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  fileError.value = "";
  notice.value = "";
  restoreError.value = "";
  try {
    if (file.size > 30 * 1024 * 1024) throw new Error("请选择 30 MB 以内的 JSON 备份。");
    pending.value = await ledger.readBackup(await file.text());
  } catch (error) {
    fileError.value = error instanceof SyntaxError ? "这份文件不是有效的 JSON 备份。"
      : error instanceof Error ? error.message : "无法读取备份文件。";
  }
}

async function restore() {
  if (!pending.value || busy.value) return;
  importing.value = true;
  restoreError.value = "";
  try {
    if (!isMockMode) await ledger.revisionForSync();
    await ledger.restoreBackup(pending.value);
    pending.value = null;
    notice.value = "账本已恢复。";
    archiveRefresh.value++;
  } catch (error) {
    restoreError.value = error instanceof Error ? error.message : "恢复失败。";
  } finally {
    importing.value = false;
  }
}
</script>

<template>
  <WalletPanel title="账本迁移与备份">
    <p class="backup-note">导出全部账本、流水、账户和设置。换设备后可导入同一份 JSON 文件。</p>
    <div class="backup-actions">
      <button class="ht-btn" type="button" @click="downloadBackup">导出备份</button>
      <label class="ht-btn backup-upload" :class="{ 'is-disabled': busy }">
        导入备份
        <input type="file" accept=".json,application/json" :disabled="busy" aria-label="导入备份" @change="chooseBackup" />
      </label>
    </div>
    <p v-if="notice" class="backup-note" role="status">{{ notice }}</p>
    <p v-if="fileError" class="backup-error" role="alert">{{ fileError }}</p>

    <WalletDialog v-if="pending" title="恢复账本备份" :busy="importing" @dismiss="pending = null">
      <div class="wallet-fields">
        <p class="wallet-dialog-note">
          备份包含 {{ pending.resources.books.length }} 个账本、{{ pending.resources.records.length }} 笔流水和
          {{ pending.resources.accounts.assets.length + pending.resources.accounts.debts.length }} 个账户。
        </p>
        <p class="wallet-dialog-note">恢复会覆盖当前账本。<template v-if="!isMockMode">后端会先保留一份恢复前备份。</template></p>
        <p v-if="restoreError" class="wallet-dialog-error" role="alert">{{ restoreError }}</p>
        <div class="wallet-dialog-actions">
          <button class="ht-btn" type="button" :disabled="importing" @click="downloadBackup">下载当前备份</button>
          <button class="ht-btn" type="button" :disabled="importing" @click="pending = null">取消</button>
          <button class="ht-btn wallet-primary" type="button" :disabled="busy" @click="restore">{{ importing ? "正在恢复…" : "覆盖并恢复" }}</button>
        </div>
      </div>
    </WalletDialog>
  </WalletPanel>
  <WalletArchives v-if="!isMockMode" :key="archiveRefresh" @restore="pending = $event; restoreError = ''; fileError = ''; notice = ''" />
</template>

<style scoped lang="scss">
.backup-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
.backup-upload { position: relative; cursor: pointer; }
.backup-upload:focus-within { outline: 2px solid var(--ht-accent); outline-offset: 2px; }
.backup-upload.is-disabled { cursor: default; opacity: .6; }
.backup-upload input { position: absolute; inset: 0; width: 100%; opacity: 0; cursor: inherit; }
.backup-note, .backup-error { color: var(--ht-ink-secondary); margin: 0; font-size: 13px; line-height: 1.55; }
.backup-error { color: #99372f; }
</style>
