<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { Refresh, UploadOne, CheckOne, Attention } from "@icon-park/vue-next";
import WalletDialog from "@/components/wallet/WalletDialog.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import { useSystemUpdate } from "@/composables/useSystemUpdate";
import { isMockMode } from "@/mock";
import pkg from "../../../package.json";

const {
  info,
  loading,
  checking,
  reconnecting,
  updatedReadyReload,
  errorMessage,
  hasUpdate,
  isUpdating,
  fetchStatus,
  checkNow,
  applyUpdate,
} = useSystemUpdate();

const confirmOpen = ref(false);
const showLog = ref(false);

const serviceManagerLabels: Record<string, string> = {
  systemd: "systemd 服务守护",
  pm2: "PM2 进程守护",
  bt: "宝塔面板 Node 项目",
  nohup: "本地后台进程",
};

const currentVersion = computed(() => info.value?.currentVersion || pkg.version);
const serviceLabel = computed(() => {
  const key = info.value?.serviceManager || "";
  return serviceManagerLabels[key] || (key ? key : "本地服务");
});

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "尚未检测";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(d);
}

async function confirmAndApply() {
  confirmOpen.value = false;
  showLog.value = true;
  await applyUpdate();
}

function reloadApp() {
  window.location.reload();
}

onMounted(() => {
  if (!isMockMode) {
    void fetchStatus(true);
  }
});
</script>

<template>
  <WalletPanel
    title="版本检测与一键更新"
    subtitle="自动比对 GitHub 最新发布标签，支持在浏览器中触发后端升级"
  >
    <div v-if="isMockMode" class="update-muted">
      当前为前端 Mock 演示模式，未连接本地后端服务。通过 <code>install.sh</code> 部署完整版后即可自动检测版本并一键升级。
    </div>

    <div v-else class="update-shell">
      <div class="update-top">
        <div class="update-meta">
          <div class="update-ver-row">
            <span class="ver-chip ver-chip--current tnum">当前 v{{ currentVersion }}</span>
            <template v-if="info?.latestTag">
              <span class="ver-arrow" aria-hidden="true">→</span>
              <span
                class="ver-chip tnum"
                :class="hasUpdate ? 'ver-chip--new' : 'ver-chip--latest'"
              >
                {{ hasUpdate ? `最新 ${info.latestTag}` : `已是最新 ${info.latestTag}` }}
              </span>
            </template>
            <span v-if="info?.serviceManager" class="mgr-tag">{{ serviceLabel }}</span>
          </div>

          <p class="update-sub">
            最近检测：{{ formatDateTime(info?.checkedAt) }}
            <template v-if="info?.publishedAt">
              · 发布于 {{ formatDateTime(info.publishedAt) }}
            </template>
            <template v-if="info?.releaseUrl">
              ·
              <a :href="info.releaseUrl" target="_blank" rel="noopener noreferrer" class="update-link">
                查看 GitHub Release
              </a>
            </template>
          </p>
        </div>

        <div class="update-actions">
          <button
            type="button"
            class="up-btn up-btn--ghost"
            :disabled="checking || loading || isUpdating"
            @click="checkNow"
          >
            <Refresh theme="outline" size="14" :stroke-width="3.2" :class="{ 'is-spin': checking || loading }" />
            <span>{{ checking ? "检测中..." : "检查更新" }}</span>
          </button>

          <button
            v-if="hasUpdate && info?.canSelfUpdate && !updatedReadyReload"
            type="button"
            class="up-btn up-btn--primary"
            :disabled="isUpdating || checking"
            @click="confirmOpen = true"
          >
            <UploadOne theme="outline" size="14" :stroke-width="3.2" />
            <span>{{ isUpdating ? "正在更新..." : `一键更新到 ${info.latestTag}` }}</span>
          </button>

          <button
            v-if="updatedReadyReload"
            type="button"
            class="up-btn up-btn--success"
            @click="reloadApp"
          >
            <CheckOne theme="outline" size="14" :stroke-width="3.2" />
            <span>更新完成 · 立即刷新</span>
          </button>
        </div>
      </div>

      <!-- 检测失败或环境限制提示 -->
      <div v-if="errorMessage || info?.checkError" class="update-banner update-banner--warn">
        <Attention theme="outline" size="15" :stroke-width="3.2" />
        <span>{{ errorMessage || info?.checkError }}</span>
      </div>

      <div v-if="hasUpdate && info && !info.canSelfUpdate && info.disabledReason" class="update-banner update-banner--info">
        <Attention theme="outline" size="15" :stroke-width="3.2" />
        <span>{{ info.disabledReason }}（可在服务器终端执行 <code>./deploy.sh {{ info.latestTag }}</code> 手动更新）</span>
      </div>

      <!-- 实时更新状态条 -->
      <div
        v-if="isUpdating || reconnecting || updatedReadyReload || info?.job.status === 'manual_restart_required' || info?.job.status === 'failed'"
        class="update-banner"
        :class="{
          'update-banner--running': isUpdating || reconnecting,
          'update-banner--ok': updatedReadyReload || info?.job.status === 'manual_restart_required',
          'update-banner--warn': info?.job.status === 'failed' && !isUpdating,
        }"
      >
        <span class="status-dot" :class="{ 'is-pulse': isUpdating || reconnecting }" />
        <span class="status-text">
          <template v-if="updatedReadyReload">
            新版本 v{{ info?.currentVersion }} 已启动并恢复响应，点击右侧「立即刷新」即可加载新界面。
          </template>
          <template v-else-if="reconnecting">
            服务正在平滑重启中，正在自动重连并等待新版本恢复响应...
          </template>
          <template v-else>
            {{ info?.job.message || "正在执行更新..." }}
          </template>
        </span>
        <button
          v-if="info?.job.logTail"
          type="button"
          class="log-toggle"
          @click="showLog = !showLog"
        >
          {{ showLog ? "收起日志" : "查看日志" }}
        </button>
      </div>

      <!-- 更新日志预览 -->
      <pre v-if="showLog && info?.job.logTail" class="update-log tnum">{{ info.job.logTail }}</pre>

      <!-- Release Notes 摘要 -->
      <div v-if="info?.releaseNotes" class="release-notes">
        <div class="release-notes__title">版本说明（{{ info.latestTag }}）</div>
        <pre class="release-notes__body">{{ info.releaseNotes }}</pre>
      </div>
    </div>

    <WalletDialog
      v-if="confirmOpen"
      :title="`确认更新到 ${info?.latestTag}`"
      :busy="isUpdating"
      @dismiss="confirmOpen = false"
    >
      <p class="dialog-copy">
        即将拉取 <strong>{{ info?.latestTag }}</strong> 并执行构建与服务重启。更新期间页面会短暂断开几秒钟，独立存放的 SQLite 账本数据与每日备份不会受到任何影响。
      </p>
      <div class="dialog-actions">
        <button type="button" class="up-btn up-btn--ghost" @click="confirmOpen = false">
          取消
        </button>
        <button type="button" class="up-btn up-btn--primary" @click="confirmAndApply">
          开始更新
        </button>
      </div>
    </WalletDialog>
  </WalletPanel>
</template>

<style scoped lang="scss">
.update-muted {
  font-size: 13px;
  line-height: 1.65;
  color: var(--ht-ink-secondary);

  code {
    padding: 1px 6px;
    border-radius: 6px;
    background: var(--ht-surface-subtle);
    border: 1px solid var(--ht-line);
    font-size: 12px;
  }
}

.update-shell {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.update-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
}

.update-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.update-ver-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.ver-chip {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  border: 1px solid var(--ht-line);

  &--current {
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
  }

  &--latest {
    background: rgba(108, 223, 183, 0.16);
    border-color: rgba(108, 223, 183, 0.45);
    color: #1f7a5c;
  }

  &--new {
    background: rgba(232, 128, 123, 0.14);
    border-color: rgba(232, 128, 123, 0.42);
    color: #c24b46;
  }
}

.ver-arrow {
  color: var(--ht-ink-muted);
  font-size: 12px;
}

.mgr-tag {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ht-ink-secondary);
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
}

.update-sub {
  margin: 0;
  font-size: 12.5px;
  color: var(--ht-ink-muted);
}

.update-link {
  color: var(--ht-accent);
  text-decoration: none;
  font-weight: 600;

  &:hover {
    text-decoration: underline;
  }
}

.update-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.up-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s ease;

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  &--ghost {
    background: var(--ht-surface);
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);

    &:hover:not(:disabled) {
      background: var(--ht-surface-subtle);
    }
  }

  &--primary {
    background: var(--ht-expense, #e8807b);
    color: #fff;

    &:hover:not(:disabled) {
      filter: brightness(0.95);
    }
  }

  &--success {
    background: #2fa882;
    color: #fff;

    &:hover:not(:disabled) {
      filter: brightness(0.95);
    }
  }
}

.is-spin {
  animation: ht-spin 0.9s linear infinite;
}

@keyframes ht-spin {
  to {
    transform: rotate(360deg);
  }
}

.update-banner {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 12.5px;
  line-height: 1.55;
  border: 1px solid var(--ht-line);

  &--warn {
    background: rgba(232, 128, 123, 0.1);
    border-color: rgba(232, 128, 123, 0.34);
    color: #b4423d;
  }

  &--info {
    background: rgba(76, 164, 255, 0.1);
    border-color: rgba(76, 164, 255, 0.32);
    color: #2664a8;
  }

  &--running {
    background: rgba(109, 89, 254, 0.08);
    border-color: rgba(109, 89, 254, 0.28);
    color: #4b3bc4;
  }

  &--ok {
    background: rgba(108, 223, 183, 0.14);
    border-color: rgba(108, 223, 183, 0.42);
    color: #1c7356;
  }

  code {
    padding: 1px 5px;
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.65);
    font-size: 12px;
  }
}

.status-text {
  flex: 1;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  flex: none;

  &.is-pulse {
    animation: ht-pulse 1.2s ease-in-out infinite;
  }
}

@keyframes ht-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.35; transform: scale(0.8); }
}

.log-toggle {
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  text-decoration: underline;
  padding: 2px 4px;
}

.update-log {
  margin: 0;
  padding: 12px 14px;
  max-height: 220px;
  overflow: auto;
  border-radius: 12px;
  background: #1b1d22;
  color: #e6e9ef;
  font-size: 11.5px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-all;
}

.release-notes {
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
}

.release-notes__title {
  font-size: 12px;
  font-weight: 700;
  color: var(--ht-ink);
  margin-bottom: 6px;
}

.release-notes__body {
  margin: 0;
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--ht-ink-secondary);
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 180px;
  overflow: auto;
}

.dialog-copy {
  margin: 0 0 18px;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--ht-ink-secondary);
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
