<template>
  <header class="m-topbar">
    <div class="m-topbar__left">
      <button
        v-if="!isTabPage"
        type="button"
        class="m-topbar__back"
        aria-label="返回"
        @click="goBack"
      >
        <Left theme="outline" size="18" :stroke-width="3.4" aria-hidden="true" />
      </button>
      <h1 class="m-topbar__title">{{ title }}</h1>
    </div>

    <button
      type="button"
      class="m-topbar__tool"
      :class="{ 'is-on': ledger.privacyMode }"
      :aria-pressed="ledger.privacyMode"
      :aria-label="ledger.privacyMode ? '显示金额' : '隐藏金额'"
      @click="ledger.togglePrivacyMode()"
    >
      <PreviewCloseOne
        v-if="ledger.privacyMode"
        theme="outline"
        size="17"
        :stroke-width="3.2"
        aria-hidden="true"
      />
      <PreviewOpen v-else theme="outline" size="17" :stroke-width="3.2" aria-hidden="true" />
    </button>
  </header>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Left, PreviewCloseOne, PreviewOpen } from "@icon-park/vue-next";
import { useLedgerStore } from "@/store/ledger";

const route = useRoute();
const router = useRouter();
const ledger = useLedgerStore();

const isTabPage = computed(() => route.path.startsWith("/m/"));
const title = computed(() => {
  if (route.path === "/records" && route.query.view === "reimburse") return "报销管理";
  return typeof route.meta.title === "string" ? route.meta.title : "";
});

function goBack() {
  if (typeof window !== "undefined" && window.history.state?.back) {
    router.back();
    return;
  }
  void router.replace("/m/more");
}
</script>

<style scoped lang="scss">
.m-topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  height: calc(48px + env(safe-area-inset-top));
  padding: env(safe-area-inset-top) 14px 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  background: rgba(247, 247, 245, 0.9);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--ht-line);
}

.m-topbar__left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.m-topbar__title {
  margin: 0;
  font-family: var(--ht-font-bold);
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--ht-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.m-topbar__back,
.m-topbar__tool {
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--ht-ink-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex: none;

  &:active {
    background: var(--ht-surface-hover);
  }
}

.m-topbar__tool.is-on {
  background: var(--ht-accent-soft);
  color: var(--ht-accent);
}
</style>
