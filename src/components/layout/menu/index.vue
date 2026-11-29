<template>
  <el-menu
    :default-active="activeIndex"
    class="el-menu-vertical-demo"
    :collapse="true"
    style="height: 100%"
  >
    <template v-for="(item, i) in menus" :key="i">
      <router-link
        :to="{ name: item.key }"
        :class="{ buttom: i === menus.length - 1 }"
        :aria-label="item.name"
      >
        <el-menu-item :index="item.index">
          <el-icon :size="50">
            <component :is="item.icon" />
          </el-icon>
          <template #title>{{ item.name }}</template>
        </el-menu-item>
      </router-link>
    </template>
  </el-menu>
  <nav class="mobile-menu" aria-label="主导航">
    <router-link v-for="item in menus" :key="item.key" :to="{ name: item.key }">
      <el-icon :size="19" aria-hidden="true"><component :is="item.icon" /></el-icon>
      <span>{{ item.name }}</span>
    </router-link>
  </nav>
</template>

<script setup lang="ts">
import { menuList } from "./menuData";
import getActiveIndex from "./routerActive";

const { menus } = menuList();
const { activeIndex } = getActiveIndex();
</script>
<style scoped lang="scss">
.buttom {
  position: fixed;
  bottom: 0;
  left: 0;
  width: 63px;
}
.el-menu-item.is-active:before {
  content: "";
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
  background-color: rgb(110, 97, 254);
  border-radius: 0 4px 4px 0;
}

.mobile-menu {
  display: none;
}

@media (max-width: 700px) {
  .el-menu-vertical-demo {
    display: none;
  }

  .mobile-menu {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    padding: 0 12px env(safe-area-inset-bottom);
    border-top: 1px solid var(--el-menu-border-color);
    background: #fff;

    a {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      min-height: 52px;
      color: #495260;
      font-size: 12px;
    }

    a[aria-current="page"] {
      background: #f1eeff;
      color: #5948b9;
    }
  }
}
</style>
