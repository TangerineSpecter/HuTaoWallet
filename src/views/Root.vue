<template>
  <div class="app-frame" :class="{ 'app-frame--mobile': isMobile }">
    <header v-if="!isMobile" class="app-frame__topbar">
      <HeaderView />
    </header>
    <MobileTopBar v-else />

    <main class="app-frame__body">
      <div
        class="app-frame__container"
        :class="{ 'app-frame__container--tabs': isMobile && isTabPage }"
      >
        <router-view :key="$route.path" />
      </div>
    </main>

    <nav
      v-if="isMobile && isTabPage"
      class="app-frame__mobile-dock"
      aria-label="移动端主导航"
    >
      <MobileTabBar />
    </nav>

    <QuickRecordModal />
  </div>
</template>

<script lang="ts" setup>
import { computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import HeaderView from "@/components/layout/header/index.vue";
import QuickRecordModal from "@/components/layout/QuickRecordModal.vue";
import MobileTopBar from "@/components/layout/mobile/MobileTopBar.vue";
import MobileTabBar from "@/components/layout/mobile/MobileTabBar.vue";
import { useIsMobile } from "@/composables/useIsMobile";

const route = useRoute();
const router = useRouter();
const { isMobile } = useIsMobile();

const isTabPage = computed(() => route.path.startsWith("/m/"));

watch(isMobile, (mobile) => {
  if (mobile) {
    if (route.path === "/" || route.path === "/main") {
      void router.replace("/m/ledger");
    }
    return;
  }
  if (route.path.startsWith("/m/")) {
    void router.replace("/main");
  }
});
</script>

<style scoped lang="scss">
.app-frame {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--ht-canvas);
}

.app-frame__topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  height: var(--ht-topbar-height);
  background: rgba(247, 247, 245, 0.85);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--ht-line);
}

.app-frame__body {
  flex: 1;
  min-width: 0;
}

.app-frame__container {
  max-width: 1380px;
  margin: 0 auto;
  padding: 20px 28px 48px;
}

.app-frame__mobile-dock {
  display: none;
}

@media (max-width: 1120px) {
  .app-frame__container {
    padding: 18px 18px 40px;
  }
}

.app-frame--mobile {
  // icon-park 的图标外层 span 带行高，直接居中会整体偏上，这里统一压平基线
  :deep(.i-icon) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    line-height: 0;
  }

  .app-frame__container {
    padding: 12px 14px calc(24px + env(safe-area-inset-bottom));
  }

  .app-frame__container--tabs {
    padding-bottom: calc(92px + env(safe-area-inset-bottom));
  }

  // 二级页复用桌面页面：只隐藏与移动顶栏重复的标题区，保留右侧操作区
  .app-frame__container :deep(.wallet-context__left) {
    display: none;
  }

  .app-frame__container :deep(.wallet-context) {
    padding: 0 0 2px;
    gap: 8px;
  }

  .app-frame__mobile-dock {
    display: block;
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 40;
    background: rgba(255, 255, 255, 0.94);
    backdrop-filter: blur(14px);
    border-top: 1px solid var(--ht-line);
  }
}
</style>
