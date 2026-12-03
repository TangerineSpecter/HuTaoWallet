<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import api from "@/api/api";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import { useLedgerStore } from "@/store/ledger";

type Kind = "webdav" | "sftp";
type Backup = Awaited<ReturnType<ReturnType<typeof useLedgerStore>["readBackup"]>>;
interface ArchiveStatus {
  automatic: boolean;
  files: string[];
  recoveryFiles: string[];
  lastError: string;
  remotes: Record<Kind, boolean>;
}
interface RemoteResponse { fingerprint: string | null; content: string | null }
interface Preview { kind: Kind; fingerprint: string | null; backup: Backup | null; invalid: boolean }
const emit = defineEmits<{ (event: "restore", backup: Backup): void }>();
const ledger = useLedgerStore();
const status = ref<ArchiveStatus>();
const busy = ref(false);
const notice = ref("");
const error = ref("");
const preview = ref<Preview>();
const confirming = ref(false);
const labels = { webdav: "WebDAV", sftp: "SFTP" };
const kinds: Kind[] = ["webdav", "sftp"];
const prefix = "/wallet-archives";
const unavailable = computed(() => busy.value || !ledger.walletReady || ledger.resettingWallet || ledger.walletConflict);

async function run(action: () => Promise<void>) {
  busy.value = true;
  error.value = "";
  notice.value = "";
  try {
    await action();
  } catch (failure) {
    const response = failure as { response?: { data?: { message?: string } }; message?: string };
    error.value = response.response?.data?.message ?? response.message ?? "操作失败，请重试。";
  } finally {
    busy.value = false;
  }
}

async function refresh() {
  status.value = (await api.get<ArchiveStatus>(prefix, { timeout: 10_000 })).data;
}
onMounted(() => void run(refresh));

async function toggleAutomatic() {
  if (!status.value) return;
  const automatic = !status.value.automatic;
  await run(async () => {
    status.value = (await api.put<ArchiveStatus>(prefix, { automatic }, { timeout: 20_000 })).data;
    notice.value = automatic ? "已启用每日自动备份。" : "已暂停每日自动备份。";
  });
}

async function backupNow() {
  await run(async () => {
    await ledger.revisionForSync();
    status.value = (await api.post<ArchiveStatus>(`${prefix}/local`, {}, { timeout: 20_000 })).data;
    notice.value = "已保存今天的本地备份。";
  });
}

async function previewLocal(name: string) {
  await run(async () => {
    const { data } = await api.get<string>(`${prefix}/local/${encodeURIComponent(name)}`, { responseType: "text", timeout: 20_000 });
    emit("restore", await ledger.readBackup(data));
  });
}

async function inspect(kind: Kind) {
  preview.value = undefined;
  await run(async () => {
    const { data } = await api.get<RemoteResponse>(`${prefix}/remote/${kind}`, { timeout: 80_000 });
    const checked: Preview = { kind, fingerprint: data.fingerprint, backup: null, invalid: false };
    if (data.content !== null) {
      try {
        checked.backup = await ledger.readBackup(data.content);
      } catch {
        checked.invalid = true;
      }
    }
    preview.value = checked;
  });
}

function restoreRemote() {
  const backup = preview.value?.backup;
  if (!backup) return;
  emit("restore", backup);
  preview.value = undefined;
}

function formatRecovery(name: string) {
  const day = name.slice(15, 23);
  const clock = name.slice(23, 29);
  const timestamp = new Date(`${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}T${clock.slice(0, 2)}:${clock.slice(2, 4)}:${clock.slice(4)}Z`);
  return timestamp.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
}

async function upload() {
  const target = preview.value;
  if (!target) return;
  await run(async () => {
    const revision = await ledger.revisionForSync();
    await api.put(`${prefix}/remote/${target.kind}`, { fingerprint: target.fingerprint, revision }, { timeout: 150_000 });
    confirming.value = false;
    preview.value = undefined;
    notice.value = `本地账本已上传到 ${labels[target.kind]}。`;
  });
}
</script>

<template>
  <WalletPanel title="自动备份与远端同步">
    <div class="archive-section">
      <header class="archive-heading">
        <h3>本地自动备份</h3>
        <button v-if="status" class="ht-btn" type="button" :disabled="busy" @click="toggleAutomatic">{{ status.automatic ? "暂停自动备份" : "启用自动备份" }}</button>
      </header>
      <p class="archive-note">后端运行时，按北京时间每天保留一份账本备份，最多保留 14 天版本。</p>
      <div class="archive-actions">
        <button class="ht-btn" type="button" :disabled="unavailable || !status" @click="backupNow">立即备份</button>
        <button class="ht-btn" type="button" :disabled="busy" @click="run(refresh)">刷新状态</button>
        <span v-if="status?.files[0]" class="archive-note tnum">最近备份 {{ status.files[0].slice(6, 16) }}</span>
      </div>
      <details v-if="status?.files.length || status?.recoveryFiles.length">
        <summary>查看本地备份</summary>
        <ul class="archive-list">
          <li v-for="name in [...status.files, ...status.recoveryFiles]" :key="name">
            <span class="tnum">{{ name.startsWith('hutao-') ? name.slice(6, 16) : `恢复前备份 · ${formatRecovery(name)}` }}</span>
            <div class="archive-actions">
              <a class="ht-btn" :href="`/api/v1${prefix}/local/${encodeURIComponent(name)}`" :download="name">下载</a>
              <button class="ht-btn" :disabled="unavailable" type="button" @click="previewLocal(name)">预览恢复</button>
            </div>
          </li>
        </ul>
      </details>
      <p v-if="status?.lastError" class="wallet-dialog-error" role="alert">{{ status.lastError }}</p>
    </div>

    <div class="archive-section archive-section--remote">
      <h3>WebDAV / SFTP</h3>
      <p class="archive-note">通过服务端配置连接。每次同步传输整份账本，可手动上传或拉取，适用于在两台设备之间切换。</p>
      <ul class="archive-list">
        <li v-for="kind in kinds" :key="kind">
          <span>{{ labels[kind] }} <small>{{ status?.remotes[kind] ? "已配置" : status ? "服务端未配置" : "正在读取配置" }}</small></span>
          <button class="ht-btn" type="button" :disabled="unavailable || !status?.remotes[kind]" @click="inspect(kind)">检查 {{ labels[kind] }}</button>
        </li>
      </ul>
      <p v-if="busy" class="archive-note" role="status">正在处理…</p>
      <p v-if="notice" class="archive-note" role="status">{{ notice }}</p>
      <p v-if="error && !confirming" class="wallet-dialog-error" role="alert">{{ error }}</p>
      <div v-if="preview" class="remote-preview">
        <p v-if="preview.backup" class="tnum">
          {{ labels[preview.kind] }} 上有 {{ preview.backup.resources.books.length }} 个账本、{{ preview.backup.resources.records.length }} 笔流水。
          保存于 {{ new Date(preview.backup.exportedAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" }) }}（北京时间）。
        </p>
        <p v-else-if="preview.invalid" class="wallet-dialog-error" role="alert">{{ labels[preview.kind] }} 上的备份损坏或格式不受支持。可用本地账本覆盖该文件。</p>
        <p v-else>{{ labels[preview.kind] }} 目录里还没有胡桃钱包备份。</p>
        <div class="archive-actions">
          <button v-if="preview.backup" class="ht-btn" type="button" :disabled="unavailable" @click="restoreRemote">预览拉取并恢复</button>
          <button class="ht-btn" type="button" :disabled="unavailable" @click="error = ''; confirming = true">上传本地账本</button>
        </div>
      </div>
    </div>

    <WalletDialog v-if="confirming && preview" title="上传本地账本" :busy="busy" @dismiss="confirming = false">
      <div class="wallet-fields">
        <p class="wallet-dialog-note">{{ preview.fingerprint !== null ? `此操作会替换 ${labels[preview.kind]} 中的远端备份。` : `将整份账本保存到 ${labels[preview.kind]}。` }}</p>
        <p v-if="error" class="wallet-dialog-error" role="alert">{{ error }}</p>
        <div class="wallet-dialog-actions">
          <button class="ht-btn" type="button" :disabled="busy" @click="confirming = false">取消</button>
          <button class="ht-btn wallet-primary" type="button" :disabled="busy" @click="upload">{{ busy ? "正在上传…" : "确认上传" }}</button>
        </div>
      </div>
    </WalletDialog>
  </WalletPanel>
</template>

<style scoped lang="scss">
.archive-section { display: grid; gap: 9px; }
.archive-section--remote { border-top: 1px solid var(--ht-line); padding-top: 14px; }
.archive-heading, .archive-list li { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.archive-section h3 { font-size: 15px; }
.archive-note, .archive-list small { color: var(--ht-ink-secondary); font-size: 13px; }
.archive-list small { margin-inline-start: 6px; }
.archive-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.archive-actions a { text-decoration: none; }
.archive-list { padding: 0; list-style: none; margin: 0; }
.archive-list li { border-bottom: 1px solid var(--ht-line); padding: 7px 0; font-size: 13px; }
summary { cursor: pointer; font-size: 13px; }
.remote-preview { display: grid; gap: 8px; font-size: 13px; }
</style>
