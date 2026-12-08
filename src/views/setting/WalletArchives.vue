<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import api from "@/api/api";
import WalletChoice from "@/components/wallet/WalletChoice.vue";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import { useLedgerStore } from "@/store/ledger";

type Kind = "webdav" | "sftp";
type AutoSyncMode = "off" | "change" | "hourly" | "daily";
type ConfigSource = "ui" | "env" | "none";
type Backup = Awaited<ReturnType<ReturnType<typeof useLedgerStore>["readBackup"]>>;

interface PublicWebDavConfig {
  url: string;
  username: string;
  hasPassword: boolean;
}

interface PublicSftpConfig {
  host: string;
  port: number;
  user: string;
  directory: string;
  identity: string;
  knownHosts: string;
}

interface RemoteChannelStatus<C> {
  configured: boolean;
  source: ConfigSource;
  autoSync: AutoSyncMode;
  syncing: boolean;
  lastSyncedAt: string | null;
  lastSyncedFile: string | null;
  lastError: string;
  config: C | null;
}

interface ArchiveStatus {
  retentionCount: number;
  automatic: boolean;
  files: string[];
  recoveryFiles: string[];
  lastError: string;
  remotes: {
    webdav: RemoteChannelStatus<PublicWebDavConfig>;
    sftp: RemoteChannelStatus<PublicSftpConfig>;
  };
}

interface RemoteBackupItem {
  name: string;
  createdAt: string | null;
  size?: number;
  legacy: boolean;
}

const emit = defineEmits<{ (event: "restore", backup: Backup): void }>();
const ledger = useLedgerStore();

const status = ref<ArchiveStatus>();
const busy = ref(false);
const notice = ref("");
const error = ref("");
const prefix = "/wallet-archives";

const labels: Record<Kind, string> = { webdav: "WebDAV", sftp: "SFTP" };
const kinds: Kind[] = ["webdav", "sftp"];
const autoSyncChoices: { value: AutoSyncMode; label: string }[] = [
  { value: "off", label: "关闭（仅手动同步）" },
  { value: "change", label: "数据变更后自动同步" },
  { value: "hourly", label: "每小时自动同步" },
  { value: "daily", label: "每天自动同步" },
];
const autoSyncText: Record<AutoSyncMode, string> = {
  off: "手动",
  change: "变更后自动",
  hourly: "每小时自动",
  daily: "每天自动",
};
const sourceText: Record<ConfigSource, string> = {
  ui: "页面已配置",
  env: "环境变量",
  none: "未配置",
};

const remoteLists = reactive<Record<Kind, RemoteBackupItem[] | null>>({ webdav: null, sftp: null });
const listOpen = reactive<Record<Kind, boolean>>({ webdav: false, sftp: false });
const loadingKind = reactive<Record<Kind, boolean>>({ webdav: false, sftp: false });

const editingKind = ref<Kind | null>(null);
const dialogBusy = ref(false);
const dialogNotice = ref("");
const dialogError = ref("");

const webdavForm = reactive({
  url: "",
  username: "",
  password: "",
  hasSavedPassword: false,
  autoSync: "change" as AutoSyncMode,
});

const sftpForm = reactive({
  host: "",
  port: "22",
  user: "",
  directory: "",
  identity: "",
  knownHosts: "",
  autoSync: "change" as AutoSyncMode,
});

const retentionCount = computed(() => status.value?.retentionCount ?? 10);
const unavailable = computed(() => busy.value || !ledger.walletReady || ledger.resettingWallet || ledger.walletConflict);

function extractError(failure: unknown): string {
  const response = failure as { response?: { data?: { message?: string } }; message?: string };
  return response.response?.data?.message ?? response.message ?? "操作失败，请重试。";
}

async function run(action: () => Promise<void>) {
  busy.value = true;
  error.value = "";
  notice.value = "";
  try {
    await action();
  } catch (failure) {
    error.value = extractError(failure);
  } finally {
    busy.value = false;
  }
}

async function refresh() {
  status.value = (await api.get<ArchiveStatus>(prefix, { timeout: 10_000 })).data;
}

onMounted(() => void run(refresh));

function formatDateTime(iso: string | null) {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
}

function formatSize(bytes?: number) {
  if (bytes === undefined) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function channelSummary(kind: Kind): string {
  const channel = status.value?.remotes[kind];
  if (!channel?.configured || !channel.config) return "";
  if (kind === "webdav") {
    const cfg = channel.config as PublicWebDavConfig;
    return cfg.username ? `${cfg.url}（${cfg.username}）` : cfg.url;
  }
  const cfg = channel.config as PublicSftpConfig;
  return `${cfg.user}@${cfg.host}:${cfg.port}${cfg.directory}`;
}

function openConfig(kind: Kind) {
  editingKind.value = kind;
  dialogNotice.value = "";
  dialogError.value = "";
  const channel = status.value?.remotes[kind];
  if (kind === "webdav") {
    const cfg = channel?.config as PublicWebDavConfig | null | undefined;
    webdavForm.url = cfg?.url ?? "";
    webdavForm.username = cfg?.username ?? "";
    webdavForm.password = "";
    webdavForm.hasSavedPassword = Boolean(cfg?.hasPassword);
    webdavForm.autoSync = channel?.configured ? channel.autoSync : "change";
  } else {
    const cfg = channel?.config as PublicSftpConfig | null | undefined;
    sftpForm.host = cfg?.host ?? "";
    sftpForm.port = String(cfg?.port ?? 22);
    sftpForm.user = cfg?.user ?? "";
    sftpForm.directory = cfg?.directory ?? "";
    sftpForm.identity = cfg?.identity ?? "";
    sftpForm.knownHosts = cfg?.knownHosts ?? "";
    sftpForm.autoSync = channel?.configured ? channel.autoSync : "change";
  }
}

function buildFormPayload(kind: Kind) {
  if (kind === "webdav") {
    return {
      autoSync: webdavForm.autoSync,
      keepPassword: webdavForm.hasSavedPassword && !webdavForm.password && Boolean(webdavForm.username.trim()),
      config: {
        url: webdavForm.url.trim(),
        username: webdavForm.username.trim(),
        password: webdavForm.password,
      },
    };
  }
  return {
    autoSync: sftpForm.autoSync,
    config: {
      host: sftpForm.host.trim(),
      port: Number(sftpForm.port || 22),
      user: sftpForm.user.trim(),
      directory: sftpForm.directory.trim(),
      identity: sftpForm.identity.trim(),
      knownHosts: sftpForm.knownHosts.trim(),
    },
  };
}

async function testConnection() {
  const kind = editingKind.value;
  if (!kind || dialogBusy.value) return;
  dialogBusy.value = true;
  dialogNotice.value = "";
  dialogError.value = "";
  try {
    const payload = buildFormPayload(kind);
    const { data } = await api.post<{ ok: boolean; count: number; message: string }>(
      `${prefix}/remote/${kind}/test`,
      { config: payload.config, keepPassword: payload.keepPassword },
      { timeout: 35_000 },
    );
    dialogNotice.value = data.message;
  } catch (failure) {
    dialogError.value = extractError(failure);
  } finally {
    dialogBusy.value = false;
  }
}

async function saveConfig() {
  const kind = editingKind.value;
  if (!kind || dialogBusy.value) return;
  dialogBusy.value = true;
  dialogNotice.value = "";
  dialogError.value = "";
  try {
    const payload = buildFormPayload(kind);
    status.value = (await api.put<ArchiveStatus>(`${prefix}/remote/${kind}/config`, payload, { timeout: 20_000 })).data;
    editingKind.value = null;
    remoteLists[kind] = null;
    notice.value = `已保存 ${labels[kind]} 配置（${autoSyncText[payload.autoSync]}）。`;
    error.value = "";
  } catch (failure) {
    dialogError.value = extractError(failure);
  } finally {
    dialogBusy.value = false;
  }
}

async function clearSavedConfig() {
  const kind = editingKind.value;
  if (!kind || dialogBusy.value) return;
  dialogBusy.value = true;
  dialogNotice.value = "";
  dialogError.value = "";
  try {
    status.value = (
      await api.put<ArchiveStatus>(`${prefix}/remote/${kind}/config`, { clearConfig: true }, { timeout: 20_000 })
    ).data;
    editingKind.value = null;
    remoteLists[kind] = null;
    listOpen[kind] = false;
    notice.value = `已清除 ${labels[kind]} 的页面配置。`;
    error.value = "";
  } catch (failure) {
    dialogError.value = extractError(failure);
  } finally {
    dialogBusy.value = false;
  }
}

async function updateAutoSync(kind: Kind, value: string) {
  const mode = value as AutoSyncMode;
  if (!status.value || status.value.remotes[kind].autoSync === mode) return;
  await run(async () => {
    status.value = (
      await api.put<ArchiveStatus>(`${prefix}/remote/${kind}/config`, { autoSync: mode }, { timeout: 20_000 })
    ).data;
    notice.value = `${labels[kind]} 已切换为「${autoSyncText[mode]}」。`;
  });
}

async function loadRemoteBackups(kind: Kind) {
  loadingKind[kind] = true;
  error.value = "";
  try {
    const { data } = await api.get<{ backups: RemoteBackupItem[] }>(`${prefix}/remote/${kind}/backups`, { timeout: 45_000 });
    remoteLists[kind] = data.backups;
    listOpen[kind] = true;
  } catch (failure) {
    error.value = extractError(failure);
  } finally {
    loadingKind[kind] = false;
  }
}

async function toggleRemoteBackups(kind: Kind) {
  if (listOpen[kind]) {
    listOpen[kind] = false;
    return;
  }
  await loadRemoteBackups(kind);
}

async function syncNow(kind: Kind) {
  loadingKind[kind] = true;
  error.value = "";
  notice.value = "";
  try {
    await ledger.revisionForSync();
    const { data } = await api.post<{ uploaded: boolean; fileName: string | null; pruned: number; status: ArchiveStatus }>(
      `${prefix}/remote/${kind}/sync`,
      {},
      { timeout: 120_000 },
    );
    status.value = data.status;
    notice.value = data.pruned > 0
      ? `已同步到 ${labels[kind]}（${data.fileName}），并自动清理了 ${data.pruned} 份早期版本。`
      : `已同步到 ${labels[kind]}（${data.fileName}）。`;
    if (listOpen[kind]) {
      await loadRemoteBackups(kind);
    }
  } catch (failure) {
    error.value = extractError(failure);
    await refresh().catch(() => undefined);
  } finally {
    loadingKind[kind] = false;
  }
}

async function previewRemoteBackup(kind: Kind, name: string) {
  loadingKind[kind] = true;
  error.value = "";
  try {
    const { data } = await api.get<{ name: string; content: string }>(
      `${prefix}/remote/${kind}/backups/${encodeURIComponent(name)}`,
      { timeout: 80_000 },
    );
    emit("restore", await ledger.readBackup(data.content));
  } catch (failure) {
    error.value = extractError(failure);
  } finally {
    loadingKind[kind] = false;
  }
}

async function toggleAutomatic() {
  if (!status.value) return;
  const automatic = !status.value.automatic;
  await run(async () => {
    status.value = (await api.put<ArchiveStatus>(prefix, { automatic }, { timeout: 20_000 })).data;
    notice.value = automatic ? "已启用本机每日自动备份。" : "已暂停本机每日自动备份。";
  });
}

async function backupLocalNow() {
  await run(async () => {
    await ledger.revisionForSync();
    status.value = (await api.post<ArchiveStatus>(`${prefix}/local`, {}, { timeout: 20_000 })).data;
    notice.value = "已保存今天的本机备份。";
  });
}

async function previewLocal(name: string) {
  await run(async () => {
    const { data } = await api.get<string>(`${prefix}/local/${encodeURIComponent(name)}`, {
      responseType: "text",
      timeout: 20_000,
    });
    emit("restore", await ledger.readBackup(data));
  });
}

function formatRecovery(name: string) {
  const day = name.slice(15, 23);
  const clock = name.slice(23, 29);
  const timestamp = new Date(
    `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}T${clock.slice(0, 2)}:${clock.slice(2, 4)}:${clock.slice(4)}Z`,
  );
  return timestamp.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
}
</script>

<template>
  <WalletPanel title="远端自动同步备份">
    <div class="archive-section">
      <div class="archive-heading">
        <p class="archive-note">
          支持将账本自动备份到你的 WebDAV 或 SFTP 远端目录，每个远端自动保留最近
          <strong class="tnum">{{ retentionCount }}</strong> 份历史版本，超出自动清理。连接凭据仅保存在本机后端，不会随账本备份导出。
        </p>
        <button class="ht-btn" type="button" :disabled="busy" @click="run(refresh)">刷新状态</button>
      </div>

      <p v-if="notice" class="archive-notice" role="status">{{ notice }}</p>
      <p v-if="error" class="wallet-dialog-error" role="alert">{{ error }}</p>

      <div class="remote-grid">
        <section v-for="kind in kinds" :key="kind" class="remote-card">
          <header class="remote-card__head">
            <div class="remote-card__title">
              <h3>{{ labels[kind] }}</h3>
              <span
                class="remote-badge"
                :class="{ 'is-ready': status?.remotes[kind].configured }"
              >
                {{ status ? sourceText[status.remotes[kind].source] : "读取中…" }}
              </span>
              <span
                v-if="status?.remotes[kind].configured"
                class="remote-badge"
                :class="{ 'is-auto': status.remotes[kind].autoSync !== 'off' }"
              >
                {{ autoSyncText[status.remotes[kind].autoSync] }}
              </span>
            </div>
            <button class="ht-btn" type="button" :disabled="busy || loadingKind[kind]" @click="openConfig(kind)">
              {{ status?.remotes[kind].configured ? "修改配置" : "配置连接" }}
            </button>
          </header>

          <p v-if="channelSummary(kind)" class="remote-target tnum">{{ channelSummary(kind) }}</p>
          <p v-else class="archive-note">尚未配置连接地址，点击「配置连接」即可开启远端同步与自动备份。</p>

          <p v-if="status?.remotes[kind].syncing" class="archive-note" role="status">正在向 {{ labels[kind] }} 同步备份…</p>
          <p v-else-if="status?.remotes[kind].lastSyncedAt" class="remote-meta tnum">
            最近同步：{{ formatDateTime(status.remotes[kind].lastSyncedAt) }}
            <span v-if="status.remotes[kind].lastSyncedFile">（{{ status.remotes[kind].lastSyncedFile }}）</span>
          </p>
          <p v-if="status?.remotes[kind].lastError" class="wallet-dialog-error" role="alert">
            上次同步异常：{{ status.remotes[kind].lastError }}
          </p>

          <div v-if="status?.remotes[kind].configured" class="remote-controls">
            <div class="remote-choice-wrap">
              <WalletChoice
                label="自动同步频率"
                :model-value="status.remotes[kind].autoSync"
                :choices="autoSyncChoices"
                @update:model-value="updateAutoSync(kind, $event)"
              />
            </div>
            <div class="archive-actions">
              <button
                class="ht-btn remote-sync-btn"
                type="button"
                :disabled="unavailable || loadingKind[kind] || status.remotes[kind].syncing"
                @click="syncNow(kind)"
              >
                {{ loadingKind[kind] || status.remotes[kind].syncing ? "同步中…" : "立即同步" }}
              </button>
              <button
                class="ht-btn"
                type="button"
                :disabled="unavailable || loadingKind[kind]"
                @click="toggleRemoteBackups(kind)"
              >
                {{ listOpen[kind] ? "收起远端备份" : "查看远端备份" }}
              </button>
            </div>
          </div>

          <div v-if="listOpen[kind]" class="remote-backups">
            <div class="remote-backups__bar">
              <span>远端历史版本（最多保留 {{ retentionCount }} 份）</span>
              <button
                class="ht-btn ht-btn--compact"
                type="button"
                :disabled="loadingKind[kind]"
                @click="loadRemoteBackups(kind)"
              >
                刷新列表
              </button>
            </div>
            <p v-if="!remoteLists[kind]?.length" class="archive-note">远端目录里还没有备份，点击「立即同步」生成第一份。</p>
            <ul v-else class="archive-list">
              <li v-for="item in remoteLists[kind]" :key="item.name">
                <div class="backup-item-info">
                  <span class="backup-item-time tnum">
                    {{ item.legacy ? "旧版单文件备份" : (formatDateTime(item.createdAt) || item.name) }}
                  </span>
                  <small class="tnum">
                    {{ item.name }}<template v-if="item.size !== undefined"> · {{ formatSize(item.size) }}</template>
                  </small>
                </div>
                <button
                  class="ht-btn ht-btn--compact"
                  type="button"
                  :disabled="unavailable || loadingKind[kind]"
                  @click="previewRemoteBackup(kind, item.name)"
                >
                  预览恢复
                </button>
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>

    <details class="local-archive-fold">
      <summary>
        本机磁盘自动备份（兜底）
        <span v-if="status?.files[0]" class="tnum"> · 最近 {{ status.files[0].slice(6, 16) }}</span>
      </summary>
      <div class="archive-section local-archive-body">
        <div class="archive-heading">
          <p class="archive-note">后端运行时在本机磁盘按天保留一份本地副本（最多保留 {{ retentionCount }} 份），恢复远端或本地备份前也会先自动留存恢复前快照。</p>
          <button v-if="status" class="ht-btn" type="button" :disabled="busy" @click="toggleAutomatic">
            {{ status.automatic ? "暂停本机备份" : "启用本机备份" }}
          </button>
        </div>
        <div class="archive-actions">
          <button class="ht-btn" type="button" :disabled="unavailable || !status" @click="backupLocalNow">立即生成本机备份</button>
        </div>
        <p v-if="status?.lastError" class="wallet-dialog-error" role="alert">{{ status.lastError }}</p>
        <ul v-if="status?.files.length || status?.recoveryFiles.length" class="archive-list">
          <li v-for="name in [...status.files, ...status.recoveryFiles]" :key="name">
            <span class="tnum">{{ name.startsWith("hutao-") ? name.slice(6, 16) : `恢复前快照 · ${formatRecovery(name)}` }}</span>
            <div class="archive-actions">
              <a class="ht-btn ht-btn--compact" :href="`/api/v1${prefix}/local/${encodeURIComponent(name)}`" :download="name">下载</a>
              <button class="ht-btn ht-btn--compact" :disabled="unavailable" type="button" @click="previewLocal(name)">预览恢复</button>
            </div>
          </li>
        </ul>
      </div>
    </details>

    <WalletDialog
      v-if="editingKind === 'webdav'"
      title="配置 WebDAV 远端同步"
      :busy="dialogBusy"
      @dismiss="editingKind = null"
    >
      <form class="wallet-fields" @submit.prevent="saveConfig">
        <label>
          WebDAV 目录地址
          <input
            v-model="webdavForm.url"
            type="url"
            required
            placeholder="https://dav.example.com/hutaowallet 或局域网 http://..."
            autocomplete="off"
          />
        </label>
        <div class="field-row">
          <label class="wallet-field">
            用户名（可选）
            <input v-model="webdavForm.username" type="text" placeholder="目录无需认证可留空" autocomplete="username" />
          </label>
          <label class="wallet-field">
            密码（可选）
            <input
              v-model="webdavForm.password"
              type="password"
              :placeholder="webdavForm.hasSavedPassword ? '已保存，留空保持不变' : '留空表示无密码'"
              autocomplete="new-password"
            />
          </label>
        </div>
        <WalletChoice
          label="自动同步频率"
          :model-value="webdavForm.autoSync"
          :choices="autoSyncChoices"
          up
          @update:model-value="webdavForm.autoSync = $event as AutoSyncMode"
        />
        <p class="wallet-dialog-note">
          远端目录须已存在且具备读写权限（兼容坚果云、Alist、群晖、飞牛、Nextcloud 等）。同步时自动保留最近 {{ retentionCount }} 份历史备份。
        </p>
        <p v-if="dialogNotice" class="archive-notice" role="status">{{ dialogNotice }}</p>
        <p v-if="dialogError" class="wallet-dialog-error" role="alert">{{ dialogError }}</p>
        <div class="wallet-dialog-actions dialog-actions-split">
          <button
            v-if="status?.remotes.webdav.source === 'ui'"
            class="ht-btn danger-btn"
            type="button"
            :disabled="dialogBusy"
            @click="clearSavedConfig"
          >
            清除页面配置
          </button>
          <div class="archive-actions">
            <button class="ht-btn" type="button" :disabled="dialogBusy" @click="testConnection">测试连接</button>
            <button class="ht-btn" type="button" :disabled="dialogBusy" @click="editingKind = null">取消</button>
            <button class="ht-btn wallet-primary" type="submit" :disabled="dialogBusy">
              {{ dialogBusy ? "保存中…" : "保存配置" }}
            </button>
          </div>
        </div>
      </form>
    </WalletDialog>

    <WalletDialog
      v-if="editingKind === 'sftp'"
      title="配置 SFTP 远端同步"
      :busy="dialogBusy"
      @dismiss="editingKind = null"
    >
      <form class="wallet-fields" @submit.prevent="saveConfig">
        <div class="field-row field-row--host">
          <label class="wallet-field">
            服务器主机
            <input v-model="sftpForm.host" type="text" required placeholder="192.168.1.10 或 nas.example.com" autocomplete="off" />
          </label>
          <label class="wallet-field">
            端口
            <input v-model="sftpForm.port" type="number" min="1" max="65535" required placeholder="22" />
          </label>
        </div>
        <div class="field-row">
          <label class="wallet-field">
            SSH 用户名
            <input v-model="sftpForm.user" type="text" required placeholder="例如 backup" autocomplete="off" />
          </label>
          <label class="wallet-field">
            远端绝对目录
            <input v-model="sftpForm.directory" type="text" required placeholder="/home/backup/hutao" autocomplete="off" />
          </label>
        </div>
        <label>
          SSH 私钥绝对路径（可选）
          <input
            v-model="sftpForm.identity"
            type="text"
            placeholder="留空则使用本机 OpenSSH 默认密钥或 ssh-agent"
            autocomplete="off"
          />
        </label>
        <label>
          known_hosts 绝对路径（可选）
          <input
            v-model="sftpForm.knownHosts"
            type="text"
            placeholder="留空则使用 OpenSSH 默认配置并自动信任首次连接"
            autocomplete="off"
          />
        </label>
        <WalletChoice
          label="自动同步频率"
          :model-value="sftpForm.autoSync"
          :choices="autoSyncChoices"
          up
          @update:model-value="sftpForm.autoSync = $event as AutoSyncMode"
        />
        <p class="wallet-dialog-note">
          使用本机 OpenSSH 密钥认证（免密码交互），远端目录须已存在且可写。同步时自动保留最近 {{ retentionCount }} 份历史备份。
        </p>
        <p v-if="dialogNotice" class="archive-notice" role="status">{{ dialogNotice }}</p>
        <p v-if="dialogError" class="wallet-dialog-error" role="alert">{{ dialogError }}</p>
        <div class="wallet-dialog-actions dialog-actions-split">
          <button
            v-if="status?.remotes.sftp.source === 'ui'"
            class="ht-btn danger-btn"
            type="button"
            :disabled="dialogBusy"
            @click="clearSavedConfig"
          >
            清除页面配置
          </button>
          <div class="archive-actions">
            <button class="ht-btn" type="button" :disabled="dialogBusy" @click="testConnection">测试连接</button>
            <button class="ht-btn" type="button" :disabled="dialogBusy" @click="editingKind = null">取消</button>
            <button class="ht-btn wallet-primary" type="submit" :disabled="dialogBusy">
              {{ dialogBusy ? "保存中…" : "保存配置" }}
            </button>
          </div>
        </div>
      </form>
    </WalletDialog>
  </WalletPanel>
</template>

<style scoped lang="scss">
.archive-section {
  display: grid;
  gap: 12px;
}

.archive-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.archive-note {
  margin: 0;
  flex: 1;
  min-width: 220px;
  color: var(--ht-ink-secondary);
  font-size: 13px;
  line-height: 1.55;
}

.archive-notice {
  margin: 0;
  color: var(--ht-money-income-ink);
  font-size: 13px;
  line-height: 1.5;
}

.remote-grid {
  display: grid;
  gap: 12px;
}

.remote-card {
  display: grid;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--ht-line);
  border-radius: 12px;
  background: var(--ht-canvas);
}

.remote-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.remote-card__title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;

  h3 {
    margin: 0;
    font-size: 15px;
    color: var(--ht-ink);
  }
}

.remote-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  border: 1px solid var(--ht-line);
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 12px;

  &.is-ready {
    border-color: rgba(33, 143, 106, 0.25);
    background: var(--ht-money-income-bg);
    color: var(--ht-money-income-ink);
  }

  &.is-auto {
    border-color: var(--ht-accent-border);
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
  }
}

.remote-target,
.remote-meta {
  margin: 0;
  font-size: 12.5px;
  color: var(--ht-ink-secondary);
  word-break: break-all;
}

.remote-controls {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 4px;
}

.remote-choice-wrap {
  flex: 1;
  min-width: 190px;
  max-width: 240px;
}

.archive-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.remote-sync-btn {
  background: var(--ht-ink);
  border-color: var(--ht-ink);
  color: var(--ht-surface);

  &:hover {
    border-color: var(--ht-ink);
    opacity: 0.9;
  }
}

.ht-btn--compact {
  min-height: 30px;
  padding: 3px 9px;
  font-size: 12.5px;
}

.remote-backups {
  display: grid;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--ht-line);
}

.remote-backups__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12.5px;
  color: var(--ht-ink-secondary);
}

.archive-list {
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    padding: 8px 0;
    border-bottom: 1px solid var(--ht-line);
    font-size: 13px;

    &:last-child {
      border-bottom: 0;
      padding-bottom: 0;
    }
  }
}

.backup-item-info {
  display: grid;
  gap: 2px;
  min-width: 0;

  small {
    color: var(--ht-ink-muted);
    font-size: 12px;
    word-break: break-all;
  }
}

.backup-item-time {
  color: var(--ht-ink);
  font-size: 13px;
}

.local-archive-fold {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--ht-line);

  summary {
    cursor: pointer;
    font-size: 13px;
    color: var(--ht-ink-secondary);
    user-select: none;
  }
}

.local-archive-body {
  margin-top: 12px;
}

.field-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.field-row--host {
  grid-template-columns: minmax(0, 1fr) 92px;
}

.dialog-actions-split {
  justify-content: space-between !important;
  align-items: center;
}

.danger-btn {
  color: #99372f;
  border-color: rgba(153, 55, 47, 0.25);

  &:hover {
    border-color: rgba(153, 55, 47, 0.5);
  }
}

@media (max-width: 560px) {
  .field-row,
  .field-row--host {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
