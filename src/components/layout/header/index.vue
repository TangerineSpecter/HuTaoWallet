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
            :title="`当前版本 v${appVersion} · 点击查看关于`"
          >
            <span class="brand__version-dot" aria-hidden="true" />
            <span>v{{ appVersion }}</span>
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
          v-model="ledger.searchQuery"
          type="text"
          class="search-pill__input"
          placeholder="搜索账单、备注或金额..."
          aria-label="搜索账单"
          @focus="searchFocused = true"
          @blur="searchFocused = false"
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

      <!-- 账本切换 -->
      <div class="popover-wrap" ref="bookWrapRef">
        <button
          type="button"
          class="tool-btn"
          :aria-expanded="bookMenuOpen"
          @click="toggleBookMenu"
        >
          <BookOpen theme="outline" size="14" :stroke-width="3.2" />
          <span class="hide-md">{{ ledger.currentBook }}</span>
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
          class="tool-btn"
          title="记账模板"
          :aria-expanded="templateMenuOpen"
          @click="toggleTemplateMenu"
        >
          <Notes theme="outline" size="14" :stroke-width="3.2" />
          <span class="hide-lg">模板</span>
        </button>
        <div v-if="templateMenuOpen" class="dropdown-panel dropdown-panel--wide">
          <div class="dropdown-panel__title">一键套用记账模板</div>
          <button
            v-for="tpl in quickTemplates"
            :key="tpl.id"
            type="button"
            class="dropdown-item"
            @click="useTemplate(tpl)"
          >
            <span class="tpl-meta">
              <span class="tpl-name">{{ tpl.label }}</span>
              <span class="tpl-sub">{{ tpl.account }}</span>
            </span>
            <span class="tpl-amount tnum">-¥{{ tpl.amount }}</span>
          </button>
        </div>
      </div>

      <!-- 主按钮：记一笔 -->
      <button type="button" class="record-cta" @click="ledger.openRecordModal()">
        <Plus theme="outline" size="15" :stroke-width="3.8" />
        <span>记一笔</span>
      </button>

      <!-- 用户徽章 -->
      <button type="button" class="user-seal" title="胡堂主 · 已开启本地示例账本" aria-label="个人中心">
        胡
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, type Component } from "vue";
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
} from "@icon-park/vue-next";
import { menuList } from "@/components/layout/menu/menuData";
import { quickTemplates, useLedgerStore, type QuickTemplate } from "@/store/ledger";
import pkg from "../../../../package.json";

const appVersion = pkg.version;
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
const bookMenuOpen = ref(false);
const templateMenuOpen = ref(false);

const bookWrapRef = ref<HTMLElement | null>(null);
const tplWrapRef = ref<HTMLElement | null>(null);

function toggleBookMenu() {
  bookMenuOpen.value = !bookMenuOpen.value;
  templateMenuOpen.value = false;
}

function toggleTemplateMenu() {
  templateMenuOpen.value = !templateMenuOpen.value;
  bookMenuOpen.value = false;
}

function selectBook(book: string) {
  ledger.currentBook = book;
  bookMenuOpen.value = false;
}

function useTemplate(tpl: QuickTemplate) {
  templateMenuOpen.value = false;
  ledger.openRecordModal({
    category: tpl.category,
    subCategory: tpl.subCategory,
    name: tpl.name,
    amount: tpl.amount,
    account: tpl.account,
    type: tpl.type,
    icon: tpl.icon,
    remark: `${tpl.account} · ${tpl.subCategory}`,
  });
}

function handleDocumentClick(event: MouseEvent) {
  const target = event.target as Node;
  if (bookWrapRef.value && !bookWrapRef.value.contains(target)) {
    bookMenuOpen.value = false;
  }
  if (tplWrapRef.value && !tplWrapRef.value.contains(target)) {
    templateMenuOpen.value = false;
  }
}

function handleShortcutKeydown(event: KeyboardEvent) {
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

  if (!/^[1-9]$/.test(event.key)) return;
  const idx = Number(event.key) - 1;
  const targetMenu = menus[idx];
  if (!targetMenu) return;

  event.preventDefault();
  bookMenuOpen.value = false;
  templateMenuOpen.value = false;
  if (route.name !== targetMenu.key) {
    router.push({ name: targetMenu.key });
  }
}

onMounted(() => {
  document.addEventListener("click", handleDocumentClick);
  window.addEventListener("keydown", handleShortcutKeydown);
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
}

.brand__version-dot {
  width: 4.5px;
  height: 4.5px;
  border-radius: 50%;
  background: var(--ht-accent);
  opacity: 0.85;
  flex: none;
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
}

.top-nav__item {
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
  flex: none;
}

.search-pill {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 220px;
  height: 36px;
  padding: 0 11px;
  border-radius: 10px;
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  transition: width 0.2s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.16s ease, box-shadow 0.16s ease;

  &.is-focused {
    width: 270px;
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
  transition: background 0.15s ease;

  &:hover {
    background: #fde2dc;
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
    min-width: 232px;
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

@media (max-width: 1240px) {
  .hide-lg {
    display: none;
  }

  .search-pill {
    width: 165px;

    &.is-focused {
      width: 205px;
    }
  }
}

@media (max-width: 1060px) {
  .topbar {
    padding: 0 18px;
  }

  .hide-md {
    display: none;
  }

  .top-nav__item {
    padding: 0 8px;
    font-size: 12.5px;
  }
}

@media (max-width: 860px) {
  .topbar {
    padding: 10px 14px;
    flex-wrap: wrap;
    gap: 10px;
  }

  .brand-sep,
  .top-nav {
    display: none;
  }

  .topbar__left {
    flex: none;
  }

  .topbar__right {
    flex: 1;
    justify-content: flex-end;
    flex-wrap: wrap;
  }

  .search-pill {
    order: 5;
    width: 100%;
    flex-basis: 100%;

    &.is-focused {
      width: 100%;
    }
  }
}
</style>
