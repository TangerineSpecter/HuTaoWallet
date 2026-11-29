<script setup lang="ts">
import { computed, ref } from "vue";
import { House, Iphone, Timer, VideoPlay, Wallet } from "@element-plus/icons-vue";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import { billingRules } from "@/views/walletDemoData";
import { utils } from "@/utils/utils";

const { formatMoney } = utils;
const icons = { House, Iphone, Timer, VideoPlay, Wallet };
const filters = ["全部", "支出", "收入"] as const;
const filter = ref<(typeof filters)[number]>("全部");
const active = billingRules.filter(rule => rule.active);
const upcoming = active.filter(rule => rule.kind === "支出");
const outgoing = upcoming.reduce((sum, rule) => sum + rule.amount, 0);
const incoming = active.filter(rule => rule.kind === "收入")
  .reduce((sum, rule) => sum + rule.amount, 0);
const visibleRules = computed(() => billingRules.filter(rule =>
  filter.value === "全部" || rule.kind === filter.value
));
</script>

<template>
  <WalletPage title="周期" description="查看每月重复发生的账单和下一次扣款。" icon="Calendar" scope="2026 年 12 月">
    <WalletPanel title="每月固定收支" tone="cyan">
      <dl class="wallet-metrics">
        <div class="wallet-metric wallet-metric--purple">
          <dt>预计固定支出</dt>
          <dd>{{ formatMoney(outgoing) }}</dd>
        </div>
        <div class="wallet-metric wallet-metric--mint">
          <dt>预计固定收入</dt>
          <dd>{{ formatMoney(incoming) }}</dd>
        </div>
        <div class="wallet-metric">
          <dt>进行中的周期</dt>
          <dd>{{ active.length }} 项</dd>
        </div>
      </dl>
    </WalletPanel>

    <div class="wallet-grid">
      <WalletPanel title="周期账单" tone="purple" class="period-rules">
        <template #actions>
          <div class="wallet-filters" role="group" aria-label="筛选周期账单">
            <button v-for="option in filters" :key="option" type="button"
              :aria-pressed="filter === option" @click="filter = option">{{ option }}</button>
          </div>
        </template>
        <ul class="wallet-list">
          <li v-for="rule in visibleRules" :key="rule.name" class="wallet-row wallet-pair">
            <div class="wallet-row__identity">
              <el-icon class="wallet-row__icon" aria-hidden="true">
                <component :is="icons[rule.icon]" />
              </el-icon>
              <div>
                <h3>{{ rule.name }}</h3>
                <p class="wallet-muted">{{ rule.account }} · 每月 {{ rule.day }} 日</p>
              </div>
            </div>
            <div class="wallet-pair__value">
              <strong :class="{ 'wallet-positive': rule.kind === '收入' }">
                {{ rule.kind === "收入" ? "+" : "−" }}{{ formatMoney(rule.amount) }}
              </strong>
              <p class="wallet-muted">{{ rule.active ? rule.kind : "已暂停" }}</p>
            </div>
          </li>
        </ul>
      </WalletPanel>

      <WalletPanel title="下次扣款" tone="orange" class="period-upcoming">
        <ol class="wallet-list">
          <li v-for="rule in upcoming" :key="rule.name" class="wallet-row wallet-pair">
            <div class="wallet-row__identity">
              <time class="period-date" :datetime="'2026-12-' + String(rule.day).padStart(2, '0')">12 月 {{ rule.day }} 日</time>
              <div>
                <h3>{{ rule.name }}</h3>
                <p class="wallet-muted">{{ rule.category }}</p>
              </div>
            </div>
            <strong class="wallet-pair__value">{{ formatMoney(rule.amount) }}</strong>
          </li>
        </ol>
      </WalletPanel>
    </div>
  </WalletPage>
</template>

<style scoped lang="scss">
.period-date {
  flex: none;
  padding: 4px 7px;
  border-radius: 5px;
  background: #fff2ec;
  color: #86472d;
  font-size: 12px;
}
</style>
