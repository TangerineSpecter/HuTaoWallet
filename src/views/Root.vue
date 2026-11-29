<template>
  <div class="common-layout">
    <el-container>
      <el-header>
        <HeaderView />
      </el-header>
      <el-container class="workspace">
        <el-aside class="aside">
          <MenuView />
        </el-aside>
        <el-main :key="$route.path" class="main-box">
          <router-view />
        </el-main>
      </el-container>
    </el-container>
  </div>
</template>

<script lang="ts" setup>
import { ref } from "vue";
import {
  Document,
  Menu as IconMenu,
  Location,
  Setting,
} from "@element-plus/icons-vue";
import MenuView from "@/components/layout/menu/index.vue";
import HeaderView from "@/components/layout/header/index.vue";

import { store } from '@/store/index'
let piniaStoreA = store()
console.log(piniaStoreA.piniaMsg);

piniaStoreA.piniaMsg = "edit msg"
console.log(piniaStoreA.piniaMsg)

piniaStoreA.$patch({
  piniaMsg: "patch msg",
  name: "patch name"
})

console.log(piniaStoreA.name)

piniaStoreA.setName("set name")
</script>

<style scoped lang="scss">
.common-layout {
  min-height: 100vh;
  min-width: 100%;
  position: fixed;
  top: 0;
  left: 0;
  overflow-y: hidden;
  box-shadow: var(--el-box-shadow);
  font-family: system-ui, sans-serif;
}

.aside {
  left: 0;
  height: 100%;
  width: auto;
  overflow: auto;
  overflow-x: hidden;
  top: 0;
}

.el-container {
  height: 100vh;
  width: 100%;
}

.main-box {
  background: var(--el-bg-color-page);
}

@media (max-width: 700px) {
  .common-layout {
    min-height: 0;
    width: 100%;
  }

  .common-layout > .el-container {
    height: 100dvh;
  }

  .el-header {
    height: auto;
    padding: 0 16px;
  }

  .workspace {
    flex: 1;
    flex-direction: column;
    min-height: 0;
    height: auto;
  }

  .aside {
    order: 1;
    height: auto;
    width: 100%;
    overflow: visible;
  }

  .main-box {
    min-height: 0;
    padding: 16px;
  }
}
</style>
