<script setup lang="ts">
import { computed } from "vue";
import {
  BankCard,
  BookOpen,
  CalendarThree,
  ChartPie,
  Exchange,
  Tips,
  Wallet,
} from "@icon-park/vue-next";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import SystemUpdatePanel from "@/views/about/SystemUpdatePanel.vue";
import { isMockMode } from "@/mock";
import { useLedgerStore } from "@/store/ledger";
import pkg from "../../../package.json";

const ledger = useLedgerStore();
const appVersion = pkg.version;

const summaryMetrics = computed(() => [
  {
    label: "独立账本空间",
    value: `${ledger.bookList.length} 个`,
    sub: `当前：${ledger.currentBook}`,
    dotCls: "ht-kpi-dot--transfer",
  },
  {
    label: "已管理账户",
    value: `${ledger.accounts.length + ledger.debtAccounts.length} 个`,
    sub: "覆盖资金 · 信用 · 充值 · 理财",
    dotCls: "ht-kpi-dot--income",
  },
  {
    label: "货币与通用标签",
    value: `${ledger.exchangeRates.length} 币种 · ${ledger.tags.length} 标签`,
    sub: `主货币：${ledger.baseCurrency}`,
    dotCls: "ht-kpi-dot--repay",
  },
  {
    label: "已记录账单流水",
    value: `${ledger.transactions.length} 笔`,
    sub: "支持一 / 二级分类细致归档",
    dotCls: "ht-kpi-dot--expense",
  },
]);

const featureCards = [
  {
    title: "记账顺手，一单多维归档",
    desc: "支出、收入、转账与还款分流清晰，支持一/二级精细分类、任意组合多个通用标签以及即时外币折算。",
    icon: Wallet,
    tone: "expense",
  },
  {
    title: "多账本隔离，也可一键合并对账",
    desc: "日常账本、旅行基金、宠物专项各自维护独立分类目录；进入统计页即可自由勾选任意账本联合查看。",
    icon: BookOpen,
    tone: "transfer",
  },
  {
    title: "四类账户分隔，资金负债一目了然",
    desc: "将资金账户、信用账户、充值账户与理财账户分组呈现，支持按单个账户指定不同主货币与自动净资产汇算。",
    icon: BankCard,
    tone: "income",
  },
  {
    title: "年 / 月 / 日视图与标签穿透",
    desc: "不仅能按周、按月追踪累计剪刀差，还支持点击一级分类下钻二级明细，并按跨账本标签复盘每一笔偏好开销。",
    icon: ChartPie,
    tone: "repay",
  },
  {
    title: "月度预算守门与周期扣款提醒",
    desc: "实时盯紧各大类预算消耗比例与预警红线，对信用卡到期还款、房租及订阅续费提前感知，远离逾期。",
    icon: CalendarThree,
    tone: "expense",
  },
  {
    title: "参考汇率试算与多币种换算",
    desc: "每日同步常用币种参考汇率并支持手动校准，记外币时自动换算为主货币入账，账单明细同时保留原币种金额。",
    icon: Exchange,
    tone: "transfer",
  },
];

const semantics = [
  {
    label: "支出 / 信用负债",
    sample: "-¥268.50",
    hint: "日常消费支出与信用账户待还金额",
    cls: "is-expense",
  },
  {
    label: "收入 / 资金账户",
    sample: "+¥12,500.00",
    hint: "薪资理财入账与高流动资金账户余额",
    cls: "is-income",
  },
  {
    label: "转账 / 充值账户",
    sample: "¥1,314.00",
    hint: "账户之间资金调拨与储值卡预充",
    cls: "is-transfer",
  },
  {
    label: "还款 / 理财账户",
    sample: "¥2,480.00",
    hint: "归还信用卡账单与稳健配置理财",
    cls: "is-repay",
  },
];

const changelogItems = [
  "新增「资金 / 信用 / 充值 / 理财」四类账户分组展示与绿色/红色金额语义区分",
  "支持「年 / 月 / 日」三视图统计切换、多账本联合勾选及通用标签统计分析",
  "新增账户独立主货币、实时汇率维护及「记一笔」多币种自动折算入账",
  "完善分账本一 / 二级分类管理，记账与统计分析实现细粒度下钻联动",
];

const tips = [
  "直接按键盘数字键 1–7，即可按顶部导航顺序快速切换「主页 / 账户 / 预算 / 周期 / 统计 / 设置 / 关于」。",
  "点击首页日历中的任意日期，可快速查看该日所有流水与当天的收支合计。",
  "在「记一笔」切换不同付款账户时，输入币种会自动跟随切换到该账户的主货币。",
  "在统计页点击环形图任意分类，即可下钻展开其全部二级分类构成。",
];
</script>

<template>
  <WalletPage
    title="关于"
    description="胡桃记账本 · 轻量、清透的个人财务与日常记账工作台。"
    :scope="`v${appVersion}`"
  >
    <!-- 顶部品牌名片与当前工作台概览 -->
    <section class="about-banner">
      <div class="about-banner__main">
        <div class="about-brand">
          <span class="about-brand__seal">
            <img src="/fire_logo.png" alt="胡桃记账本徽标" />
          </span>
          <div class="about-brand__copy">
            <div class="about-brand__title-row">
              <h2>胡桃记账本</h2>
              <span class="version-pill tnum">v{{ appVersion }}</span>
              <span class="mode-badge">{{ isMockMode ? "本地演示版" : "本地账本版" }}</span>
            </div>
            <p class="about-brand__slogan">
              把繁杂的账目拆成清清楚楚的每一天——专注日常记账、多账本分类核算、多币种资产管理与周期预算守护，没有多余干扰，只保留真正好用的一目了然。
            </p>
          </div>
        </div>
      </div>

      <div class="metric-strip">
        <div
          v-for="m in summaryMetrics"
          :key="m.label"
          class="metric-cell"
        >
          <div class="metric-cell__head">
            <span class="ht-kpi-dot" :class="m.dotCls" />
            <span>{{ m.label }}</span>
          </div>
          <strong class="metric-cell__val tnum">{{ m.value }}</strong>
          <span class="metric-cell__sub">{{ m.sub }}</span>
        </div>
      </div>
    </section>

    <!-- 版本检测与一键更新 -->
    <SystemUpdatePanel />

    <!-- 核心功能导览卡片网格 -->
    <WalletPanel title="功能导览" subtitle="覆盖记账、多账本、四类账户与多维统计">
      <div class="feature-grid">
        <article v-for="card in featureCards" :key="card.title" class="feature-card">
          <div class="feature-card__top">
            <span class="feature-card__icon" :class="`icon--${card.tone}`">
              <component :is="card.icon" theme="outline" size="18" :stroke-width="3.2" />
            </span>
          </div>

          <h3 class="feature-card__title">{{ card.title }}</h3>
          <p class="feature-card__desc">{{ card.desc }}</p>
        </article>
      </div>
    </WalletPanel>

    <!-- 底部双栏：色彩语义图例 & 最近更新与贴士 -->
    <div class="wallet-grid">
      <WalletPanel title="色彩与数字约定" subtitle="全站保持统一视觉语言，看颜色即可分辨资金流向">
        <div class="semantic-grid">
          <div v-for="item in semantics" :key="item.label" class="semantic-card">
            <div class="semantic-card__head">
              <span class="semantic-dot" :class="item.cls" />
              <span class="semantic-label">{{ item.label }}</span>
            </div>
            <strong class="semantic-sample tnum" :class="item.cls">{{ item.sample }}</strong>
            <span class="semantic-hint">{{ item.hint }}</span>
          </div>
        </div>
      </WalletPanel>

      <WalletPanel :title="`近期更新 · v${appVersion}`" subtitle="常用小贴士与运行说明">
        <ul class="changelog-list">
          <li v-for="(item, idx) in changelogItems" :key="idx" class="changelog-item">
            <span class="changelog-dot" aria-hidden="true" />
            <span>{{ item }}</span>
          </li>
        </ul>

        <div class="tips-box">
          <div class="tips-box__title">
            <Tips theme="outline" size="14" :stroke-width="3.2" />
            <span>使用小贴士</span>
          </div>
          <ul class="tips-list">
            <li v-for="(tip, idx) in tips" :key="idx">
              <span class="tip-num tnum">0{{ idx + 1 }}</span>
              <span>{{ tip }}</span>
            </li>
          </ul>
        </div>

        <p class="mode-footer">
          当前运行于 <strong>{{ isMockMode ? "本地演示环境" : "本地账本服务" }}</strong>
          {{ isMockMode ? "，所有记账、改币种、建账本与打标签操作均支持实时交互预览。" : "，账单修改将保存到本地 SQLite。" }}
        </p>
      </WalletPanel>
    </div>
  </WalletPage>
</template>

<style scoped lang="scss">
.about-banner {
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  border-radius: var(--ht-radius-xl);
  padding: 24px 26px 20px;
  box-shadow: var(--ht-shadow-card);
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.about-banner__main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
}

.about-brand {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.about-brand__seal {
  width: 56px;
  height: 56px;
  flex: none;
  border-radius: 15px;
  background: linear-gradient(135deg, #fff4f1 0%, #ffe6df 100%);
  border: 1px solid var(--ht-accent-border);
  display: grid;
  place-items: center;

  img {
    width: 34px;
    height: 34px;
    object-fit: contain;
  }
}

.about-brand__copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.about-brand__title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;

  h2 {
    margin: 0;
    font-family: var(--ht-font-bold);
    font-size: 19px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--ht-ink);
  }
}

.version-pill {
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  font-size: 11.5px;
  font-weight: 650;
  color: var(--ht-ink-secondary);
}

.mode-badge {
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-money-income-bg);
  color: #218f6a;
  font-size: 11px;
  font-weight: 650;
}

.about-brand__slogan {
  margin: 0;
  font-size: 13.5px;
  color: var(--ht-ink-secondary);
  line-height: 1.65;
}

.metric-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  padding-top: 18px;
  border-top: 1px solid var(--ht-line);
}

.metric-cell {
  padding: 12px 14px;
  border-radius: 13px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.metric-cell__head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 550;
  color: var(--ht-ink-secondary);
}

.metric-cell__val {
  font-size: 18px;
  font-weight: 700;
  color: var(--ht-ink);
  letter-spacing: -0.02em;
}

.metric-cell__sub {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

/* ── 功能导览 6 宫格 ── */
.feature-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.feature-card {
  padding: 16px 18px;
  border-radius: 14px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  display: flex;
  flex-direction: column;
  gap: 9px;
  transition: border-color 0.15s ease, background 0.15s ease;

  &:hover {
    background: var(--ht-surface);
    border-color: var(--ht-line-strong);
  }
}

.feature-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.feature-card__icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;

  &.icon--expense {
    background: var(--ht-money-expense-bg);
    color: var(--ht-money-expense);
  }

  &.icon--income {
    background: var(--ht-money-income-bg);
    color: var(--ht-money-income);
  }

  &.icon--transfer {
    background: var(--ht-money-transfer-bg);
    color: var(--ht-money-transfer);
  }

  &.icon--repay {
    background: var(--ht-money-repay-bg);
    color: var(--ht-money-repay);
  }
}

.feature-card__link {
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--ht-ink-muted);
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  cursor: pointer;
  text-decoration: none;

  &:hover {
    color: var(--ht-accent);
  }
}

.feature-card__title {
  margin: 0;
  font-size: 14px;
  font-weight: 650;
  color: var(--ht-ink);
}

.feature-card__desc {
  margin: 0;
  font-size: 12.5px;
  color: var(--ht-ink-secondary);
  line-height: 1.6;
}

/* ── 色彩与数字约定 ── */
.semantic-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.semantic-card {
  padding: 13px 14px;
  border-radius: 13px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.semantic-card__head {
  display: flex;
  align-items: center;
  gap: 7px;
}

.semantic-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;

  &.is-expense { background: var(--ht-money-expense); }
  &.is-income { background: var(--ht-money-income); }
  &.is-transfer { background: var(--ht-money-transfer); }
  &.is-repay { background: var(--ht-money-repay); }
}

.semantic-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--ht-ink-secondary);
}

.semantic-sample {
  font-size: 18px;
  font-weight: 700;

  &.is-expense { color: var(--ht-money-expense); }
  &.is-income { color: var(--ht-money-income); }
  &.is-transfer { color: var(--ht-money-transfer); }
  &.is-repay { color: var(--ht-money-repay); }
}

.semantic-hint {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
  line-height: 1.45;
}

/* ── 更新日志与贴士 ── */
.changelog-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.changelog-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12.5px;
  color: var(--ht-ink);
  line-height: 1.5;
}

.changelog-dot {
  width: 6px;
  height: 6px;
  margin-top: 6px;
  border-radius: 50%;
  background: var(--ht-accent);
  flex: none;
}

.tips-box {
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--ht-surface-subtle);
  border: 1px solid var(--ht-line);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tips-box__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 650;
  color: var(--ht-accent);
}

.tips-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;

  li {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-size: 12px;
    color: var(--ht-ink-secondary);
    line-height: 1.5;
  }
}

.tip-num {
  font-size: 11px;
  font-weight: 700;
  color: var(--ht-ink-muted);
  margin-top: 1px;
}

.mode-footer {
  margin: 0;
  font-size: 12px;
  color: var(--ht-ink-muted);
  line-height: 1.55;

  strong {
    color: var(--ht-ink-secondary);
  }
}

@media (max-width: 1040px) {
  .metric-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .feature-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metric-strip,
  .feature-grid,
  .semantic-grid {
    grid-template-columns: 1fr;
  }
}
</style>
