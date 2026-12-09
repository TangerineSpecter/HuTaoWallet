<template>
  <div class="topbar">
    <!-- 左侧：品牌徽记 + 主路由胶囊导航 -->
    <div class="topbar__left">
      <div class="brand-lockup">
        <router-link to="/main" class="brand" aria-label="胡桃记账本 首页">
          <span class="brand__seal">
            <img src="/fire_logo.png" alt="胡桃记账本" />
          </span>
        </router-link>

        <div class="brand__meta">
          <router-link to="/main" class="brand__title">胡桃记账本</router-link>
          <router-link
            to="/about"
            class="brand__version tnum"
            :class="{ 'has-update': hasUpdate }"
            :title="hasUpdate ? `发现新版本 ${latestTag} · 点击前往关于页一键更新` : `当前版本 v${appVersion} · 点击查看关于`"
          >
            <span class="brand__version-dot" aria-hidden="true" />
            <span>v{{ appVersion }}</span>
            <span v-if="hasUpdate" class="brand__update-badge">有新版</span>
          </router-link>
        </div>
      </div>

      <span class="brand-sep" aria-hidden="true" />

      <nav class="top-nav" aria-label="主导航">
        <router-link
          v-for="(item, idx) in menus"
          :key="item.key"
          :to="{ name: item.key }"
          class="top-nav__item"
          :class="{ 'is-active': route.name === item.key }"
          :title="`${item.name}（快捷键 ${idx + 1}）`"
        >
          <component
            :is="iconMap[item.key]"
            theme="outline"
            size="15"
            :stroke-width="3.2"
            aria-hidden="true"
          />
          <span>{{ item.name }}</span>
        </router-link>
      </nav>
    </div>

    <!-- 右侧：搜索、账本切换、快速模板、主记账按钮 -->
    <div class="topbar__right">
      <div class="search-pill" :class="{ 'is-focused': searchFocused }">
        <Search theme="outline" size="14" :stroke-width="3.2" class="search-pill__icon" />
        <input
          ref="searchInputRef"
          v-model="ledger.searchQuery"
          type="text"
          class="search-pill__input"
          placeholder="搜索账单（/ 聚焦）"
          title="搜索账单（按 / 聚焦，回车查全量）"
          aria-label="搜索账单"
          @focus="searchFocused = true"
          @blur="searchFocused = false"
          @keydown.enter="submitGlobalSearch"
        />
        <button
          v-if="ledger.searchQuery"
          type="button"
          class="search-pill__clear"
          aria-label="清除搜索"
          @click="ledger.searchQuery = ''"
        >
          <Close theme="outline" size="11" :stroke-width="3.5" />
        </button>
      </div>

      <!-- 隐私模式：一键隐藏/显示所有金额 -->
      <button
        type="button"
        class="tool-btn tool-btn--icon"
        :class="{ 'is-privacy-on': ledger.privacyMode }"
        :title="ledger.privacyMode ? '隐私模式已开启 · 点击显示金额（快捷键 H）' : '隐私模式 · 一键隐藏所有金额（快捷键 H）'"
        :aria-pressed="ledger.privacyMode"
        aria-label="切换隐私模式"
        @click="ledger.togglePrivacyMode()"
      >
        <PreviewCloseOne v-if="ledger.privacyMode" theme="outline" size="15" :stroke-width="3.2" />
        <PreviewOpen v-else theme="outline" size="15" :stroke-width="3.2" />
      </button>

      <!-- 账本切换 -->
      <div class="popover-wrap" ref="bookWrapRef">
        <button
          type="button"
          class="tool-btn tool-btn--book"
          :title="`切换账本（当前：${ledger.currentBook}）`"
          :aria-expanded="bookMenuOpen"
          @click="toggleBookMenu"
        >
          <BookOpen theme="outline" size="14" :stroke-width="3.2" />
          <span class="hide-md book-label">{{ ledger.currentBook }}</span>
        </button>
        <div v-if="bookMenuOpen" class="dropdown-panel">
          <div class="dropdown-panel__title">选择账本</div>
          <button
            v-for="book in ledger.books"
            :key="book"
            type="button"
            class="dropdown-item"
            :class="{ 'is-selected': ledger.currentBook === book }"
            @click="selectBook(book)"
          >
            <span>{{ book }}</span>
            <Check v-if="ledger.currentBook === book" theme="outline" size="14" :stroke-width="3.5" />
          </button>
        </div>
      </div>

      <!-- 记账模板 -->
      <div class="popover-wrap" ref="tplWrapRef">
        <button
          type="button"
          class="tool-btn tool-btn--tpl"
          title="记账模板"
          :aria-expanded="templateMenuOpen"
          @click="toggleTemplateMenu"
        >
          <Notes theme="outline" size="14" :stroke-width="3.2" />
          <span class="hide-lg">模板</span>
        </button>
        <div v-if="templateMenuOpen" class="dropdown-panel dropdown-panel--wide">
          <div class="dropdown-panel__title">一键套用记账模板</div>
          <template v-if="ledger.templates.length">
            <button
              v-for="tpl in ledger.templates"
              :key="tpl.id"
              type="button"
              class="dropdown-item"
              @click="useTemplate(tpl)"
            >
              <span class="tpl-meta">
                <span class="tpl-name">{{ tpl.label }}</span>
                <span class="tpl-sub">
                  {{ tpl.account }}<template v-if="tpl.toAccount"> → {{ tpl.toAccount }}</template><template v-else-if="tpl.debtAccount"> → 还 {{ tpl.debtAccount }}</template>
                </span>
              </span>
              <span class="tpl-amount tnum" :class="tpl.type === 1 ? 'tpl-amount--in' : tpl.type === 2 ? 'tpl-amount--tr' : tpl.type === 3 ? 'tpl-amount--rp' : ''">
                {{ tpl.type === 1 ? "+" : tpl.type === 0 ? "-" : "" }}{{ ledger.formatCurrency(tpl.amount, ledger.getAccountCurrency(tpl.account)) }}
              </span>
            </button>
          </template>
          <div v-else class="dropdown-empty">暂无快捷模板</div>
          <div class="dropdown-divider" />
          <router-link to="/setting?tab=templates" class="dropdown-item dropdown-item--link" @click="templateMenuOpen = false">
            <span>管理自定义模板…</span>
          </router-link>
        </div>
      </div>

      <!-- 主按钮：记一笔 -->
      <button type="button" class="record-cta" title="记一笔（快捷键 N）" @click="ledger.openRecordModal()">
        <Plus theme="outline" size="15" :stroke-width="3.8" />
        <span>记一笔</span>
      </button>

      <!-- 用户状态与快捷工具浮层 -->
      <div class="popover-wrap" ref="userWrapRef">
        <button
          type="button"
          class="user-seal"
          :class="{ 'is-open': userMenuOpen }"
          :aria-expanded="userMenuOpen"
          title="账房状态与快捷工具"
          aria-label="账房状态与快捷工具"
          @click="toggleUserMenu"
        >
          胡
          <span
            v-if="ledger.pendingReimbursements.length"
            class="user-seal__dot"
            aria-hidden="true"
          />
        </button>

        <div v-if="userMenuOpen" class="dropdown-panel dropdown-panel--status">
          <div class="status-card">
            <div class="status-card__head">
              <strong>胡桃账房</strong>
              <span class="status-pill" :class="syncStatusTone">{{ syncStatusText }}</span>
            </div>
            <p class="status-card__meta tnum">
              {{ isMockMode ? "本地演示模式（Mock）" : "SQLite 本地持久化" }}
              <template v-if="!isMockMode && lastSavedLabel"> · {{ lastSavedLabel }}</template>
            </p>
          </div>

          <div class="dropdown-divider" />
          <router-link to="/records" class="dropdown-item dropdown-item--link" @click="userMenuOpen = false">
            <span>全量流水明细</span>
            <span class="dropdown-hint tnum">{{ ledger.transactions.length }} 笔</span>
          </router-link>
          <router-link to="/records?view=reimburse" class="dropdown-item dropdown-item--link" @click="userMenuOpen = false">
            <span>报销管理</span>
            <span v-if="ledger.pendingReimbursements.length" class="dropdown-badge tnum">{{ ledger.pendingReimbursements.length }} 待报</span>
            <span v-else class="dropdown-hint">已结清</span>
          </router-link>
          <router-link to="/setting?tab=templates" class="dropdown-item dropdown-item--link" @click="userMenuOpen = false">
            <span>快捷模板管理</span>
            <span class="dropdown-hint tnum">{{ ledger.templates.length }} 个</span>
          </router-link>

          <div class="dropdown-divider" />
          <button type="button" class="dropdown-item" @click="ledger.togglePrivacyMode()">
            <span>{{ ledger.privacyMode ? "关闭隐私模式（显示金额）" : "开启隐私模式（隐藏金额）" }}</span>
            <span class="dropdown-kbd">H</span>
          </button>
          <button type="button" class="dropdown-item" @click="exportQuickBackup">
            <span>一键导出 JSON 备份</span>
            <span class="dropdown-hint">.json</span>
          </button>

          <div class="dropdown-divider" />
          <div class="shortcut-guide">
            <span><kbd>1</kbd>–<kbd>7</kbd> 切页面</span>
            <span><kbd>N</kbd> 记一笔</span>
            <span><kbd>/</kbd> 搜索</span>
            <span><kbd>H</kbd> 遮罩</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, type Component } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  Search,
  Close,
  BookOpen,
  Notes,
  Plus,
  Check,
  Home,
  BankCard,
  Wallet,
  CalendarThree,
  ChartPie,
  SettingTwo,
  Info,
  PreviewOpen,
  PreviewCloseOne,
} from "@icon-park/vue-next";
import { isMockMode } from "@/mock";
import { menuList } from "@/components/layout/menu/menuData";
import { useLedgerStore, type QuickTemplate } from "@/store/ledger";
import { useSystemUpdate } from "@/composables/useSystemUpdate";
import pkg from "../../../../package.json";

const appVersion = pkg.version;
const { hasUpdate, latestTag, fetchStatus: fetchSystemUpdate } = useSystemUpdate();
const route = useRoute();
const router = useRouter();
const ledger = useLedgerStore();
const { menus } = menuList();

const iconMap: Record<string, Component> = {
  main: Home,
  creditCard: BankCard,
  budget: Wallet,
  period: CalendarThree,
  pieChart: ChartPie,
  setting: SettingTwo,
  about: Info,
};

const searchFocused = ref(false);
const searchInputRef = ref<HTMLInputElement | null>(null);
const bookMenuOpen = ref(false);
const templateMenuOpen = ref(false);
const userMenuOpen = ref(false);

const bookWrapRef = ref<HTMLElement | null>(null);
const tplWrapRef = ref<HTMLElement | null>(null);
const userWrapRef = ref<HTMLElement | null>(null);

const syncStatusText = computed(() => {
  if (isMockMode) return "演示模式";
  if (ledger.walletConflict) return "需刷新同步";
  if (ledger.walletError) return "保存异常";
  if (ledger.savingWallet) return "保存中…";
  return ledger.walletReady ? "已同步" : "载入中…";
});

const syncStatusTone = computed(() => {
  if (ledger.walletConflict || ledger.walletError) return "status-pill--warn";
  if (isMockMode) return "status-pill--mock";
  return "status-pill--ok";
});

const lastSavedLabel = computed(() => {
  if (!ledger.lastSavedAt) return "";
  try {
    return new Date(ledger.lastSavedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
  } catch {
    return "";
  }
});

function toggleBookMenu() {
  bookMenuOpen.value = !bookMenuOpen.value;
  templateMenuOpen.value = false;
  userMenuOpen.value = false;
}

function toggleTemplateMenu() {
  templateMenuOpen.value = !templateMenuOpen.value;
  bookMenuOpen.value = false;
  userMenuOpen.value = false;
}

function toggleUserMenu() {
  userMenuOpen.value = !userMenuOpen.value;
  bookMenuOpen.value = false;
  templateMenuOpen.value = false;
}

function selectBook(book: string) {
  ledger.currentBook = book;
  bookMenuOpen.value = false;
}

function useTemplate(tpl: QuickTemplate) {
  templateMenuOpen.value = false;
  ledger.openRecordModal({
    category: tpl.category,
    subCategory: tpl.subCategory || "",
    name: tpl.name,
    amount: tpl.amount,
    account: tpl.account,
    toAccount: tpl.toAccount,
    debtAccount: tpl.debtAccount,
    type: tpl.type,
    icon: tpl.icon,
    book: tpl.book,
    reimbursable: tpl.reimbursable,
    excludeFromReports: tpl.excludeFromReports,
    remark: tpl.remark || (tpl.subCategory ? `${tpl.account} · ${tpl.subCategory}` : tpl.account),
  });
}

function submitGlobalSearch() {
  if (!ledger.searchQuery.trim()) return;
  if (route.name !== "main" && route.name !== "records") {
    void router.push({ name: "records" });
  }
}

function exportQuickBackup() {
  userMenuOpen.value = false;
  const file = ledger.createBackup();
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `hutaowallet-${ledger.today}.json`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function handleDocumentClick(event: MouseEvent) {
  const target = event.target as Node;
  if (bookWrapRef.value && !bookWrapRef.value.contains(target)) {
    bookMenuOpen.value = false;
  }
  if (tplWrapRef.value && !tplWrapRef.value.contains(target)) {
    templateMenuOpen.value = false;
  }
  if (userWrapRef.value && !userWrapRef.value.contains(target)) {
    userMenuOpen.value = false;
  }
}

function handleShortcutKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    bookMenuOpen.value = false;
    templateMenuOpen.value = false;
    userMenuOpen.value = false;
    return;
  }
  if (
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.isComposing ||
    ledger.recordModalOpen
  ) {
    return;
  }
  const activeEl = document.activeElement as HTMLElement | null;
  if (
    activeEl &&
    (activeEl.tagName === "INPUT" ||
      activeEl.tagName === "TEXTAREA" ||
      activeEl.tagName === "SELECT" ||
      activeEl.isContentEditable)
  ) {
    return;
  }

  if (event.key === "/") {
    event.preventDefault();
    searchInputRef.value?.focus();
    return;
  }
  if (event.key === "n" || event.key === "N") {
    event.preventDefault();
    bookMenuOpen.value = false;
    templateMenuOpen.value = false;
    userMenuOpen.value = false;
    ledger.openRecordModal();
    return;
  }
  if (event.key === "h" || event.key === "H") {
    event.preventDefault();
    ledger.togglePrivacyMode();
    return;
  }

  if (!/^[1-9]$/.test(event.key)) return;
  const idx = Number(event.key) - 1;
  const targetMenu = menus[idx];
  if (!targetMenu) return;

  event.preventDefault();
  bookMenuOpen.value = false;
  templateMenuOpen.value = false;
  userMenuOpen.value = false;
  if (route.name !== targetMenu.key) {
    router.push({ name: targetMenu.key });
  }
}

onMounted(() => {
  document.addEventListener("click", handleDocumentClick);
  window.addEventListener("keydown", handleShortcutKeydown);
  if (!isMockMode) {
    void fetchSystemUpdate();
  }
});
onUnmounted(() => {
  document.removeEventListener("click", handleDocumentClick);
  window.removeEventListener("keydown", handleShortcutKeydown);
});
</script>

<style scoped lang="scss">
.topbar {
  height: 100%;
  max-width: 1380px;
  margin: 0 auto;
  padding: 0 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.topbar__left {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 0 1 auto;
  min-width: 0;
}

.brand-lockup {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  flex: none;
}

.brand {
  display: inline-flex;
  align-items: center;
  flex: none;
}

.brand__seal {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  box-shadow: var(--ht-shadow-xs);
  display: grid;
  place-items: center;
  transition: border-color 0.15s ease;

  &:hover {
    border-color: var(--ht-line-strong);
  }

  img {
    width: 20px;
    height: 20px;
    object-fit: contain;
  }
}

.brand__meta {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-width: 0;
}

.brand__title {
  font-family: var(--ht-font-bold);
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
  color: var(--ht-ink);
  text-decoration: none;
  white-space: nowrap;
}

.brand__version {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.03em;
  color: var(--ht-ink-muted);
  text-decoration: none;
  transition: color 0.15s ease;

  &:hover {
    color: var(--ht-accent);
  }

  &.has-update {
    color: var(--ht-expense, #e8807b);
  }
}

.brand__version-dot {
  width: 4.5px;
  height: 4.5px;
  border-radius: 50%;
  background: var(--ht-accent);
  opacity: 0.85;
  flex: none;

  .has-update & {
    background: var(--ht-expense, #e8807b);
    box-shadow: 0 0 0 3px rgba(232, 128, 123, 0.24);
  }
}

.brand__update-badge {
  margin-left: 2px;
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(232, 128, 123, 0.16);
  color: #c24b46;
  font-size: 9.5px;
  font-weight: 700;
  line-height: 1.3;
}

.brand-sep {
  width: 1px;
  height: 18px;
  background: var(--ht-line-strong);
  flex: none;
}

.top-nav {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 11px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  flex: 0 1 auto;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.top-nav__item {
  flex: none;
  height: 30px;
  padding: 0 11px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ht-ink-secondary);
  white-space: nowrap;
  transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;

  &:hover {
    color: var(--ht-ink);
  }

  &.is-active {
    background: var(--ht-surface);
    color: var(--ht-ink);
    font-weight: 600;
    box-shadow: var(--ht-shadow-xs);

    :deep(svg) {
      color: var(--ht-accent);
    }
  }
}

.topbar__right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 1 auto;
  min-width: 0;
}

.search-pill {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: 0 1 210px;
  width: 210px;
  min-width: 112px;
  height: 36px;
  padding: 0 11px;
  border-radius: 10px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  transition: width 0.2s cubic-bezier(0.22, 1, 0.36, 1), flex-basis 0.2s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.16s ease, box-shadow 0.16s ease;

  &.is-focused {
    flex-basis: 250px;
    width: 250px;
    border-color: var(--ht-line-strong);
    box-shadow: 0 0 0 3px rgba(20, 21, 24, 0.05);
  }
}

.search-pill__icon {
  color: var(--ht-ink-muted);
  flex: none;
  display: inline-flex;
}

.search-pill__input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ht-ink);
  font-size: 13px;

  &::placeholder {
    color: var(--ht-ink-muted);
  }
}

.search-pill__clear {
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: var(--ht-surface-subtle);
  color: var(--ht-ink-secondary);
  cursor: pointer;

  &:hover {
    background: var(--ht-line);
  }
}

.popover-wrap {
  position: relative;
  flex: none;
}

.book-label {
  max-width: 88px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-btn {
  height: 36px;
  padding: 0 11px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--ht-line);
  border-radius: 10px;
  background: var(--ht-surface);
  color: var(--ht-ink-secondary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;

  &:hover {
    border-color: var(--ht-line-strong);
    color: var(--ht-ink);
  }
}

.record-cta {
  flex: none;
  height: 36px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 0;
  border-radius: 10px;
  background: var(--ht-accent);
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 8px rgba(225, 76, 46, 0.25);
  transition: background 0.15s ease, transform 0.12s ease;

  &:hover {
    background: var(--ht-accent-hover);
  }

  &:active {
    transform: translateY(1px);
  }
}

.user-seal {
  position: relative;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid var(--ht-accent-border);
  background: var(--ht-accent-soft);
  color: var(--ht-accent);
  font-size: 13px;
  font-weight: 700;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.15s ease, box-shadow 0.15s ease;

  &:hover,
  &.is-open {
    background: #fde2dc;
    box-shadow: 0 0 0 3px rgba(225, 76, 46, 0.14);
  }
}

.user-seal__dot {
  position: absolute;
  top: 0;
  right: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ht-accent);
  border: 1.5px solid var(--ht-surface);
}

.tool-btn--icon {
  flex: none;
  padding: 0;
  width: 34px;
  justify-content: center;

  &.is-privacy-on {
    border-color: var(--ht-accent-border);
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
  }
}

.dropdown-panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  min-width: 176px;
  padding: 6px;
  border-radius: 12px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  box-shadow: var(--ht-shadow-float);
  z-index: 40;

  &--wide {
    min-width: 248px;
  }

  &--status {
    min-width: 268px;
  }
}

.dropdown-divider {
  height: 1px;
  background: var(--ht-line);
  margin: 5px 4px;
}

.dropdown-empty {
  padding: 10px;
  text-align: center;
  font-size: 12.5px;
  color: var(--ht-ink-muted);
}

.dropdown-item--link {
  text-decoration: none;
  color: var(--ht-ink);
}

.dropdown-hint {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.dropdown-badge {
  padding: 1px 7px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-accent-soft);
  color: var(--ht-accent);
  font-size: 11px;
  font-weight: 600;
}

.dropdown-kbd {
  padding: 1px 6px;
  border-radius: 5px;
  border: 1px solid var(--ht-line-strong);
  background: var(--ht-surface-subtle);
  font-size: 11px;
  color: var(--ht-ink-secondary);
}

.tpl-amount--in { color: var(--ht-money-income-ink) !important; }
.tpl-amount--tr { color: var(--ht-money-transfer) !important; }
.tpl-amount--rp { color: var(--ht-money-repay) !important; }

.status-card {
  padding: 6px 10px;
}

.status-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13.5px;
}

.status-card__meta {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.status-pill {
  padding: 1px 7px;
  border-radius: var(--ht-radius-pill);
  font-size: 11px;
  font-weight: 600;

  &--ok {
    background: var(--ht-money-income-bg);
    color: var(--ht-money-income-ink);
  }

  &--mock {
    background: var(--ht-money-repay-bg);
    color: #216dc0;
  }

  &--warn {
    background: var(--ht-accent-soft);
    color: var(--ht-accent);
  }
}

.shortcut-guide {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 5px 10px 4px;
  font-size: 11px;
  color: var(--ht-ink-muted);

  kbd {
    padding: 0 4px;
    border-radius: 4px;
    border: 1px solid var(--ht-line-strong);
    background: var(--ht-surface-subtle);
    color: var(--ht-ink-secondary);
    font-family: inherit;
    font-size: 10.5px;
  }
}

.dropdown-panel__title {
  padding: 6px 10px 4px;
  font-size: 11.5px;
  color: var(--ht-ink-muted);
  font-weight: 500;
}

.dropdown-item {
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ht-ink);
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  cursor: pointer;
  text-align: left;

  &:hover {
    background: var(--ht-surface-hover);
  }

  &.is-selected {
    color: var(--ht-accent);
    font-weight: 600;
    background: var(--ht-accent-soft);
  }
}

.tpl-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.tpl-name {
  font-weight: 500;
  color: var(--ht-ink);
}

.tpl-sub {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

.tpl-amount {
  font-weight: 700;
  color: var(--ht-money-expense);
}

@media (max-width: 1360px) {
  .topbar {
    padding: 0 20px;
    gap: 12px;
  }

  .topbar__left {
    gap: 10px;
  }

  .top-nav__item {
    padding: 0 9px;
    gap: 5px;
  }

  .topbar__right {
    gap: 6px;
  }

  .search-pill {
    flex-basis: 176px;
    width: 176px;

    &.is-focused {
      flex-basis: 208px;
      width: 208px;
    }
  }
}

@media (max-width: 1220px) {
  .topbar {
    padding: 0 18px;
    gap: 10px;
  }

  .hide-lg {
    display: none;
  }

  .tool-btn--tpl {
    width: 36px;
    padding: 0;
    justify-content: center;
  }

  .top-nav__item {
    padding: 0 8px;
    gap: 4px;
    font-size: 12.5px;
  }

  .record-cta {
    padding: 0 11px;
  }

  .search-pill {
    flex-basis: 156px;
    width: 156px;

    &.is-focused {
      flex-basis: 184px;
      width: 184px;
    }
  }
}

@media (max-width: 1120px) {
  .hide-md {
    display: none;
  }

  .tool-btn--book {
    width: 36px;
    padding: 0;
    justify-content: center;
  }
}

@media (max-width: 1060px) {
  .topbar {
    padding: 0 16px;
    gap: 10px;
  }

  .topbar__left {
    gap: 8px;
  }

  .brand__meta {
    display: none;
  }

  .top-nav__item {
    padding: 0 7px;
    gap: 4px;
    font-size: 12.5px;
  }

  .tool-btn {
    height: 34px;
  }

  .tool-btn--tpl,
  .tool-btn--book,
  .tool-btn--icon {
    width: 34px;
    height: 34px;
    padding: 0;
    justify-content: center;
  }

  .record-cta {
    height: 34px;
    padding: 0 10px;
    font-size: 12.5px;
  }

  .search-pill {
    height: 34px;
    flex-basis: 148px;
    width: 148px;

    &.is-focused {
      flex-basis: 172px;
      width: 172px;
    }
  }
}

@media (max-width: 940px) {
  .top-nav__item :deep(svg) {
    display: none;
  }
}

@media (max-width: 860px) {
  .topbar {
    padding: 10px 12px;
    flex-wrap: wrap;
    gap: 8px 6px;
  }

  .brand__meta {
    display: flex;
  }

  .brand-sep,
  .top-nav {
    display: none;
  }

  .topbar__left {
    flex: none;
    margin-right: auto;
  }

  .topbar__right {
    display: contents;
  }

  .tool-btn {
    padding: 0 8px;
    height: 32px;
  }

  .tool-btn--tpl,
  .tool-btn--book,
  .tool-btn--icon {
    width: 32px;
    height: 32px;
    padding: 0;
  }

  .record-cta {
    height: 32px;
    padding: 0 10px;
    font-size: 12.5px;
    gap: 4px;
  }

  .user-seal {
    width: 32px;
    height: 32px;
    font-size: 12.5px;
  }

  .search-pill {
    order: 10;
    height: 36px;
    width: 100%;
    flex: 1 0 100%;

    &.is-focused {
      width: 100%;
      flex-basis: 100%;
    }
  }
}

@media (max-width: 440px) {
  .brand__meta {
    display: none;
  }
}
</style>
