<script setup lang="ts">
import { computed, ref } from "vue";
import { Bell, Calendar, CreditCard } from "@element-plus/icons-vue";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";

const name = ref("默认账本");
const currency = ref("CNY");
const weekStart = ref("周一");
const billReminder = ref(true);
const budgetReminder = ref(false);

const week = ["一", "二", "三", "四", "五", "六", "日"];
const weekLabels = computed(() => weekStart.value === "周一" ? week : ["日", ...week.slice(0, 6)]);
const previewAmount = computed(() => new Intl.NumberFormat("zh-CN", {
  style: "currency",
  currency: currency.value,
}).format(128.5));

function handleSwitchClick(event: MouseEvent) {
  // Let the checkbox handle label and keyboard activation before the wrapper cancels it.
  if (event.target instanceof HTMLInputElement) {
    event.stopPropagation();
  }
}
</script>

<template>
  <WalletPage title="设置" description="预览账本的显示方式和提醒偏好。" icon="Setting">
    <div class="wallet-grid">
      <div class="wallet-stack">
        <WalletPanel title="账本偏好">
          <div class="settings-fields">
            <label>
              <span>账本名称</span>
              <input v-model.trim="name" type="text" maxlength="24" />
            </label>
            <label>
              <span>默认货币</span>
              <select v-model="currency">
                <option value="CNY">人民币（CNY）</option>
                <option value="USD">美元（USD）</option>
                <option value="HKD">港元（HKD）</option>
              </select>
            </label>
            <label>
              <span>每周起始日</span>
              <select v-model="weekStart">
                <option>周一</option>
                <option>周日</option>
              </select>
            </label>
          </div>
        </WalletPanel>

        <WalletPanel title="提醒偏好" tone="orange">
          <ul class="wallet-list">
            <li class="wallet-row wallet-pair">
              <div class="wallet-row__identity">
                <el-icon class="wallet-row__icon" aria-hidden="true"><Calendar /></el-icon>
                <div>
                  <h3><label for="settings-bill-reminder">周期账单提醒</label></h3>
                  <p class="wallet-muted">在扣款前一天提醒</p>
                </div>
              </div>
              <el-switch id="settings-bill-reminder" v-model="billReminder" @click.capture="handleSwitchClick" />
            </li>
            <li class="wallet-row wallet-pair">
              <div class="wallet-row__identity">
                <el-icon class="wallet-row__icon" aria-hidden="true"><Bell /></el-icon>
                <div>
                  <h3><label for="settings-budget-reminder">预算用量提醒</label></h3>
                  <p class="wallet-muted">分类预算用到 90% 时提醒</p>
                </div>
              </div>
              <el-switch id="settings-budget-reminder" v-model="budgetReminder" @click.capture="handleSwitchClick" />
            </li>
          </ul>
        </WalletPanel>
      </div>

      <WalletPanel title="设置预览" tone="sky">
        <div class="settings-preview">
          <div class="wallet-pair">
            <div class="wallet-row__identity">
              <el-icon class="wallet-row__icon" aria-hidden="true"><CreditCard /></el-icon>
              <div class="settings-book">
                <h3>{{ name || "默认账本" }}</h3>
                <p class="wallet-muted">示例支出</p>
              </div>
            </div>
            <strong class="wallet-pair__value">{{ previewAmount }}</strong>
          </div>
        </div>

        <div class="settings-calendar">
          <h3>日历表头</h3>
          <div class="settings-week" aria-label="星期顺序">
            <span v-for="day in weekLabels" :key="day">周{{ day }}</span>
          </div>
        </div>

        <div class="settings-notification">
          <h3>提醒状态</h3>
          <ul class="wallet-list">
            <li class="wallet-pair"><span>周期账单提醒</span><span class="wallet-muted">{{ billReminder ? "开启" : "关闭" }}</span></li>
            <li class="wallet-pair"><span>预算用量提醒</span><span class="wallet-muted">{{ budgetReminder ? "开启" : "关闭" }}</span></li>
          </ul>
        </div>
        <p class="wallet-muted settings-note">修改即时显示在预览中，刷新页面后会还原。</p>
      </WalletPanel>
    </div>
  </WalletPage>
</template>

<style scoped lang="scss">
.settings-fields {
  display: grid;
  gap: 13px;

  label {
    display: grid;
    gap: 6px;
    font-weight: 550;
  }

  input, select {
    box-sizing: border-box;
    min-width: 0;
    min-height: 38px;
    padding: 6px 10px;
    border: 1px solid #dce0e8;
    border-radius: 6px;
    background: #fff;
    color: var(--wallet-ink);
    font: inherit;
    font-weight: 400;
  }
}

.settings-preview {
  padding: 13px;
  border-radius: 8px;
  background: var(--wallet-tint);
}

.settings-book {
  overflow-wrap: anywhere;
}

.settings-calendar,
.settings-notification {
  margin-top: 20px;
}

.settings-week {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  margin-top: 8px;
  text-align: center;

  span {
    padding: 6px 0;
    border-radius: 5px;
    background: #f1f3f7;
    font-size: 12px;
  }

  span:first-child {
    background: var(--wallet-tint);
    color: var(--wallet-accent);
    font-weight: 650;
  }
}

.settings-notification li {
  padding: 8px 0;
}

.wallet-page .settings-note {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--wallet-line);
}

.el-switch {
  --el-switch-on-color: var(--wallet-positive);
}
</style>
