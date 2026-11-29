<template>
  <el-row :gutter="20" class="wallet-header">
    <el-col :span="5" class="brand-column">
      <el-image src="/fire_logo.png" class="logo" />
      <div class="content">HuTao Wallet</div>
    </el-col>
    <el-col :span="10" class="search-column">
      <el-input
        class="common-header"
        size="large"
        placeholder="请输入账单类别、金额、备注、标签进行搜索"
        :prefix-icon="Search"
      />
    </el-col>
    <el-col :span="6" class="actions-column">
      <div class="button-group">
        <el-button size="large">默认账本</el-button>
        <el-button size="large">记账模板</el-button>
        <el-button class="record-btn" size="large" type="primary">记一笔</el-button>
        <el-button class="login-btn" size="large" type="primary" link>登录</el-button>
      </div>
    </el-col>
  </el-row>
</template>

<script setup lang="ts">
import { Search } from "@element-plus/icons-vue";
</script>
<style scoped lang="scss">
.brand-column {
  display: flex;
  flex-wrap: nowrap;
}

//logo样式
.logo {
  position: fixed;
  top: 0;
  left: 0;
  height: 60px;
  width: 63px;
  border-right: solid 1px var(--el-menu-border-color);
}

//头部组件公共样式
.common-header {
  margin-top: 10px;
  margin-left: 10px;
}

//按钮组
.button-group {
  display: flex;
  justify-content: flex-start;
  gap: 10px;
  margin-top: 10px;
  button {
    margin: 0;
  }
}
//闪光字体
.content {
  margin: auto;
  color: #d1d1d1;
  font-size: 38px;
  font-weight: bolder;
  position: fixed;
  left: 80px;
  white-space: nowrap;
  overflow: hidden;
}

.content::before {
  content: "HuTao Wallet";
  color: rgb(216, 81, 64);
  position: absolute;
  left: 0;
  top: 0;
  width: 50px;
  white-space: nowrap;
  overflow: hidden;
  // border-right: 5px solid #06ee99;
  animation: animate 5s linear infinite;
  filter: drop-shadow(0 0 10px rgb(216, 81, 64));
}

@keyframes animate {
  0% {
    width: 0;
  }
  100% {
    width: 100%;
  }
}

.login-btn {
  right: 3vh;
  top: 2vh;
  position: absolute;
}

@media (max-width: 1360px) {
  .wallet-header {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 12px;
    align-items: center;
    height: 60px;
    margin: 0 !important;
    padding-left: 44px;
  }

  .wallet-header > .el-col {
    max-width: none;
    padding: 0 !important;
  }

  .content {
    position: relative;
    left: auto;
    color: #414650;
    font-size: 19px;
  }

  .content::before {
    content: none;
  }

  .common-header, .button-group {
    margin: 0;
  }

  .button-group {
    gap: 6px;
  }

  .button-group .el-button {
    padding: 8px 10px;
    font-size: 13px;
  }

  .login-btn {
    position: static;
  }
}

@media (max-width: 700px) {
  .wallet-header {
    grid-template-columns: minmax(0, 1fr) auto auto;
    gap: 6px;
    height: auto;
    padding: 7px 0 9px;
  }

  .brand-column {
    grid-column: 1 / 3;
    grid-row: 1;
    align-items: center;
    gap: 6px;
    margin-bottom: 2px;
  }

  .logo {
    position: static;
    width: 28px;
    height: 28px;
    border-right: 0;
  }

  .content {
    margin: 0;
    font-size: 16px;
  }

  .search-column {
    grid-column: 1;
    grid-row: 2;
    min-width: 0;
  }

  .actions-column, .button-group {
    display: contents;
  }

  .button-group .el-button {
    grid-row: 2;
    padding: 0 8px;
    min-height: 36px;
    height: 36px;
  }

  .button-group .record-btn, .button-group .login-btn {
    grid-row: 1;
    justify-self: end;
  }

  .record-btn { grid-column: 2; }
  .login-btn { grid-column: 3; }

  .common-header {
    --el-input-height: 36px;
  }
}
</style>
