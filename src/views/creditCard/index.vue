<script setup lang="ts">
import { computed, ref } from "vue";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import { assetsList } from "@/views/main/components/assetsData";
import { utils } from "@/utils/utils";

const { formatMoney } = utils;
const { assetsData } = assetsList();
const groups = ["全部", "资产", "负债"] as const;
const group = ref<(typeof groups)[number]>("全部");

const accounts = [
  ...assetsData.map(account => ({
    ...account,
    group: "资产",
  })),
  {
    path: "#icon-zhaoshangyinhang",
    name: "招商银行信用卡",
    remark: "信用卡 6803",
    balance: -2480,
    type: "信用卡",
    group: "负债",
  },
];

const assets = accounts.filter(account => account.group === "资产");
const assetTotal = assets.reduce((sum, account) => sum + account.balance, 0);
const debt = -accounts.filter(account => account.group === "负债")
  .reduce((sum, account) => sum + account.balance, 0);
const visibleAccounts = computed(() => accounts.filter(account =>
  group.value === "全部" || account.group === group.value
));

const distribution = [
  { name: "储蓄卡", balance: assets.filter(account => account.type === "储蓄卡")
    .reduce((sum, account) => sum + account.balance, 0), color: "var(--wallet-accent)" },
  { name: "电子钱包", balance: assets.filter(account => account.type === "电子钱包")
    .reduce((sum, account) => sum + account.balance, 0), color: "#afa2e7" },
].map(item => ({ ...item, share: item.balance / assetTotal * 100 }));
</script>

<template>
  <WalletPage title="账户" description="查看钱包、银行卡和信用卡的余额。" icon="CreditCard" scope="默认账本">
    <WalletPanel title="资产概览" tone="sky">
      <dl class="wallet-metrics">
        <div class="wallet-metric wallet-metric--purple">
          <dt>净资产</dt>
          <dd>{{ formatMoney(assetTotal - debt) }}</dd>
        </div>
        <div class="wallet-metric">
          <dt>总资产</dt>
          <dd>{{ formatMoney(assetTotal) }}</dd>
        </div>
        <div class="wallet-metric wallet-metric--peach">
          <dt>总负债</dt>
          <dd>{{ formatMoney(debt) }}</dd>
        </div>
      </dl>
    </WalletPanel>

    <div class="wallet-grid">
      <WalletPanel title="我的账户" tone="sky">
        <template #actions>
          <div class="wallet-filters" role="group" aria-label="筛选账户类型">
            <button v-for="option in groups" :key="option" type="button"
              :aria-pressed="group === option" @click="group = option">{{ option }}</button>
          </div>
        </template>
        <p class="wallet-muted">{{ visibleAccounts.length }} 个账户</p>
        <ul class="wallet-list">
          <li v-for="account in visibleAccounts" :key="account.name" class="wallet-row wallet-pair">
            <div class="wallet-row__identity">
              <svg class="wallet-row__icon" aria-hidden="true"><use :href="account.path" /></svg>
              <div>
                <h3>{{ account.name }}</h3>
                <p class="wallet-muted">{{ account.remark }}</p>
              </div>
            </div>
            <div class="wallet-pair__value">
              <strong>{{ formatMoney(account.balance) }}</strong>
              <p class="wallet-muted">{{ account.group === "负债" ? "欠款余额" : "账户余额" }}</p>
            </div>
          </li>
        </ul>
      </WalletPanel>

      <WalletPanel title="资产分布">
        <div class="distribution-bar" aria-hidden="true">
          <span v-for="item in distribution" :key="item.name"
            :style="{ width: item.share + '%', background: item.color }" />
        </div>
        <ul class="wallet-list">
          <li v-for="item in distribution" :key="item.name" class="wallet-row wallet-pair">
            <div class="wallet-row__identity">
              <span class="distribution-dot" :style="{ background: item.color }" aria-hidden="true" />
              <h3>{{ item.name }}</h3>
            </div>
            <div class="wallet-pair__value">
              <strong>{{ formatMoney(item.balance) }}</strong>
              <p class="wallet-muted">{{ item.share.toFixed(1) }}%</p>
            </div>
          </li>
        </ul>
      </WalletPanel>
    </div>
  </WalletPage>
</template>

<style scoped lang="scss">
.distribution-bar {
  display: flex;
  gap: 2px;
  height: 12px;
  border-radius: 8px;
  overflow: hidden;
  margin: 22px 0 8px;
}

.distribution-dot {
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 50%;
}
</style>
