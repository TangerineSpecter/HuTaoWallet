<template>
  <div class="app-frame">
    <header class="app-frame__topbar">
      <HeaderView />
    </header>

    <main class="app-frame__body">
      <div class="app-frame__container">
        <router-view :key="$route.path" />
      </div>
    </main>

    <nav class="app-frame__mobile-dock" aria-label="移动端主导航">
      <MenuView />
    </nav>

    <QuickRecordModal />
  </div>
</template>

<script lang="ts" setup>
import MenuView from "@/components/layout/menu/index.vue";
import HeaderView from "@/components/layout/header/index.vue";
import QuickRecordModal from "@/components/layout/QuickRecordModal.vue";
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

@media (max-width: 860px) {
  .app-frame {
    padding-bottom: 64px;
  }

  .app-frame__topbar {
    height: auto;
  }

  .app-frame__container {
    padding: 14px 14px 24px;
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
