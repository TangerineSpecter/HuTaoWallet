import { computed, ref } from "vue";
import api from "@/api/api";
import { isMockMode } from "@/mock";
import pkg from "../../package.json";

export type UpdateJobStatus =
  | "idle"
  | "running"
  | "manual_restart_required"
  | "succeeded"
  | "failed";

export interface SystemUpdateInfo {
  currentVersion: string;
  latestVersion: string | null;
  latestTag: string | null;
  hasUpdate: boolean;
  releaseUrl: string | null;
  releaseNotes: string;
  publishedAt: string | null;
  checkedAt: string | null;
  checkError: string | null;
  canSelfUpdate: boolean;
  disabledReason: string | null;
  serviceManager: string | null;
  job: {
    status: UpdateJobStatus;
    targetTag: string | null;
    startedAt: string | null;
    finishedAt: string | null;
    message: string | null;
    logTail: string;
  };
}

const info = ref<SystemUpdateInfo | null>(null);
const loading = ref(false);
const checking = ref(false);
const applying = ref(false);
const reconnecting = ref(false);
const updatedReadyReload = ref(false);
const errorMessage = ref("");

let initialized = false;
let pollTimer: number | null = null;

function stopPolling() {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
}

function extractErrorMessage(err: unknown, fallback: string): string {
  const res = err as { response?: { data?: { message?: string } }; message?: string };
  return res?.response?.data?.message || res?.message || fallback;
}

function receiveStatus(data: SystemUpdateInfo) {
  info.value = data;
  if (
    data.job.status === "succeeded" &&
    data.job.targetTag?.replace(/^v/, "") === data.currentVersion &&
    (applying.value || data.currentVersion !== pkg.version)
  ) {
    updatedReadyReload.value = true;
    applying.value = false;
    stopPolling();
  }
}

async function pollOnce() {
  try {
    const { data } = await api.get<SystemUpdateInfo>("/system/update", { timeout: 6_000 });
    reconnecting.value = false;
    receiveStatus(data);
    errorMessage.value = "";

    if (data.job.status === "manual_restart_required" || data.job.status === "failed") {
      applying.value = false;
      stopPolling();
    }
  } catch {
    // deploy.sh 重启后端的几秒内连接会短暂中断，保持轮询等待服务恢复
    reconnecting.value = true;
  }
}

function startPolling() {
  stopPolling();
  pollTimer = window.setInterval(() => {
    void pollOnce();
  }, 1500);
}

async function fetchStatus(forceInit = false) {
  if (isMockMode) return;
  if (initialized && !forceInit && info.value) return;
  initialized = true;
  loading.value = true;
  errorMessage.value = "";
  try {
    const { data } = await api.get<SystemUpdateInfo>("/system/update", { timeout: 12_000 });
    receiveStatus(data);
    if (data.job.status === "running") {
      applying.value = true;
      startPolling();
    }
  } catch (err) {
    errorMessage.value = extractErrorMessage(err, "获取版本信息失败");
  } finally {
    loading.value = false;
  }
}

async function checkNow() {
  if (isMockMode || checking.value) return;
  checking.value = true;
  errorMessage.value = "";
  try {
    const { data } = await api.post<SystemUpdateInfo>("/system/update/check", {}, { timeout: 18_000 });
    receiveStatus(data);
  } catch (err) {
    errorMessage.value = extractErrorMessage(err, "检查更新失败，请稍后重试");
  } finally {
    checking.value = false;
  }
}

async function applyUpdate(targetTag?: string) {
  if (isMockMode || applying.value) return;
  const tag = targetTag || info.value?.latestTag || "";
  if (!tag) return;

  applying.value = true;
  reconnecting.value = false;
  updatedReadyReload.value = false;
  errorMessage.value = "";

  try {
    const { data } = await api.post<SystemUpdateInfo>(
      "/system/update/apply",
      { targetTag: tag },
      { timeout: 15_000 }
    );
    info.value = data;
    startPolling();
  } catch (err) {
    applying.value = false;
    errorMessage.value = extractErrorMessage(err, "触发更新失败");
  }
}

const hasUpdate = computed(() => !isMockMode && Boolean(info.value?.hasUpdate));
const latestTag = computed(() => info.value?.latestTag ?? null);
const isUpdating = computed(() => applying.value || info.value?.job.status === "running");

export function useSystemUpdate() {
  return {
    info,
    loading,
    checking,
    applying,
    reconnecting,
    updatedReadyReload,
    errorMessage,
    hasUpdate,
    latestTag,
    isUpdating,
    fetchStatus,
    checkNow,
    applyUpdate,
  };
}
