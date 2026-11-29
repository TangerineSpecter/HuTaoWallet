<script setup lang="ts">
import { computed, ref } from "vue";
import { Bowl, Headset, House, ShoppingBag, Van } from "@element-plus/icons-vue";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import { budgetCategories, demoMonth } from "@/views/walletDemoData";
import { utils } from "@/utils/utils";

const { formatMoney } = utils;
const icons = { Bowl, Headset, House, ShoppingBag, Van };
const categories = budgetCategories.map(category => ({
  ...category,
  balance: category.limit - category.amount,
  used: category.amount / category.limit * 100,
}));
const total = categories.reduce((sum, category) => sum + category.limit, 0);
const spent = categories.reduce((sum, category) => sum + category.amount, 0);
const used = spent / total * 100;
const attention = categories.filter(category => category.used >= 90)
  .sort((a, b) => b.used - a.used);
const onlyAttention = ref(false);
const visibleCategories = computed(() => onlyAttention.value ? attention : categories);
</script>

<template>
  <WalletPage title="预算" description="查看本月剩余预算与分类使用进度。" icon="Money" :scope="demoMonth">
    <WalletPanel title="本月预算">
      <dl class="wallet-metrics">
        <div class="wallet-metric wallet-metric--purple">
          <dt>剩余预算</dt>
          <dd>{{ formatMoney(total - spent) }}</dd>
        </div>
        <div class="wallet-metric">
          <dt>已支出</dt>
          <dd>{{ formatMoney(spent) }}</dd>
        </div>
        <div class="wallet-metric wallet-metric--mint">
          <dt>总预算</dt>
          <dd>{{ formatMoney(total) }}</dd>
        </div>
      </dl>
      <div class="budget-overall">
        <div class="wallet-pair wallet-muted"><span>总预算使用进度</span><strong>{{ used.toFixed(0) }}%</strong></div>
        <div class="wallet-track" aria-hidden="true"><span :style="{ width: Math.min(used, 100) + '%' }" /></div>
      </div>
    </WalletPanel>

    <div class="wallet-grid">
      <WalletPanel title="分类预算">
        <template #actions>
          <div class="wallet-filters" role="group" aria-label="筛选分类预算">
            <button type="button" :aria-pressed="!onlyAttention" @click="onlyAttention = false">全部</button>
            <button type="button" :aria-pressed="onlyAttention" @click="onlyAttention = true">需关注</button>
          </div>
        </template>
        <ul v-if="visibleCategories.length" class="wallet-list">
          <li v-for="category in visibleCategories" :key="category.name" class="budget-row">
            <div class="wallet-pair">
              <div class="wallet-row__identity">
                <el-icon class="budget-icon" aria-hidden="true">
                  <component :is="icons[category.icon]" />
                </el-icon>
                <h3>{{ category.name }}</h3>
              </div>
              <p class="wallet-pair__value">
                <strong>{{ formatMoney(category.amount) }}</strong>
                <span class="wallet-muted"> / {{ formatMoney(category.limit) }}</span>
              </p>
            </div>
            <div class="wallet-track" aria-hidden="true">
              <span :class="{ 'budget-over': category.balance < 0, 'budget-near': category.balance >= 0 && category.used >= 90 }"
                :style="{ width: Math.min(category.used, 100) + '%' }" />
            </div>
            <div class="wallet-pair wallet-muted">
              <span>已用 {{ category.used.toFixed(0) }}%</span>
              <span :class="{ 'wallet-warning': category.balance < 0 }">
                {{ category.balance < 0 ? "超出" : "剩余" }} {{ formatMoney(Math.abs(category.balance)) }}
              </span>
            </div>
          </li>
        </ul>
        <p v-else class="wallet-empty">目前各分类的预算使用率均低于 90%。</p>
      </WalletPanel>

      <WalletPanel title="预算提醒" tone="orange">
        <p class="wallet-muted">预算使用率达到 90% 的分类</p>
        <ul v-if="attention.length" class="wallet-list">
          <li v-for="category in attention" :key="category.name" class="wallet-row wallet-pair">
            <div>
              <h3>{{ category.name }}</h3>
              <p class="wallet-muted">{{ category.balance < 0 ? "已超预算" : "接近预算上限" }}</p>
            </div>
            <strong class="wallet-pair__value" :class="{ 'wallet-warning': category.balance < 0 }">
              {{ formatMoney(Math.abs(category.balance)) }}
              <span class="wallet-muted">{{ category.balance < 0 ? "超出" : "剩余" }}</span>
            </strong>
          </li>
        </ul>
        <p v-else class="wallet-empty">本月暂无预算提醒。</p>
      </WalletPanel>
    </div>
  </WalletPage>
</template>

<style scoped lang="scss">
.budget-overall,
.budget-row {
  display: grid;
  gap: 7px;
}

.budget-overall {
  margin-top: 15px;
}

.budget-row {
  padding: 11px 0;
}

.budget-row:first-child {
  padding-top: 0;
}

.budget-row:last-child {
  padding-bottom: 0;
}

.budget-icon {
  color: var(--wallet-muted);
  font-size: 17px;
}

.wallet-track .budget-over { background: #ba6647; }
.wallet-track .budget-near { background: #9a772d; }
</style>
