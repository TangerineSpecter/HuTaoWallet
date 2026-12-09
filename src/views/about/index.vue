<script setup lang="ts">
import { computed } from "vue";
import {
  BankCard,
  BookOpen,
  CalendarThree,
  ChartPie,
  Exchange,
  Wallet,
} from "@icon-park/vue-next";
import WalletPage from "@/components/wallet/WalletPage.vue";
import WalletPanel from "@/components/wallet/WalletPanel.vue";
import SystemUpdatePanel from "@/views/about/SystemUpdatePanel.vue";
import { useSystemUpdate } from "@/composables/useSystemUpdate";
import { isMockMode } from "@/mock";
import { useLedgerStore } from "@/store/ledger";
import pkg from "../../../package.json";

const ledger = useLedgerStore();
const appVersion = pkg.version;
const { hasUpdate, latestTag } = useSystemUpdate();

const summaryMetrics = computed(() => [
  {
    label: "独立账本",
    value: `${ledger.bookList.length} 个`,
    sub: `当前：${ledger.currentBook}`,
    dotCls: "is-transfer",
  },
  {
    label: "已管理账户",
    value: `${ledger.accounts.length + ledger.debtAccounts.length} 个`,
    sub: "资金 · 信用 · 充值 · 理财",
    dotCls: "is-income",
  },
  {
    label: "币种与标签",
    value: `${ledger.exchangeRates.length} 币种 · ${ledger.tags.length} 标签`,
    sub: `主货币：${ledger.baseCurrency}`,
    dotCls: "is-repay",
  },
  {
    label: "账单流水",
    value: `${ledger.transactions.length} 笔`,
    sub: "支持一 / 二级分类",
    dotCls: "is-expense",
  },
]);

const capabilities = [
  {
    title: "一单多维归档",
    desc: "支出、收入、转账与还款分流清晰，支持一/二级分类、多标签组合与外币即时折算。",
    icon: Wallet,
    tone: "expense",
  },
  {
    title: "多账本隔离与合算",
    desc: "不同账本各自维护独立分类目录，进入统计页可自由勾选多个账本联合对账。",
    icon: BookOpen,
    tone: "transfer",
  },
  {
    title: "四类账户与多币种",
    desc: "资金、信用、充值与理财账户分组呈现，支持独立主货币与自动净资产汇算。",
    icon: BankCard,
    tone: "income",
  },
  {
    title: "年 / 月 / 日多维统计",
    desc: "追踪收支趋势剪刀差，点击分类环形图下钻二级明细并按标签复盘开销。",
    icon: ChartPie,
    tone: "repay",
  },
  {
    title: "预算守门与周期提醒",
    desc: "盯紧分类预算消耗比例与预警红线，对信用卡还款、房租及订阅提前感知。",
    icon: CalendarThree,
    tone: "expense",
  },
  {
    title: "参考汇率与实时换算",
    desc: "支持常用币种参考汇率维护与手动校准，入账自动折算同时保留原币种金额。",
    icon: Exchange,
    tone: "transfer",
  },
];

const semantics = [
  {
    label: "支出 / 信用负债",
    sample: "-¥268.50",
    hint: "日常消费与信用待还",
    cls: "is-expense",
  },
  {
    label: "收入 / 资金账户",
    sample: "+¥12,500.00",
    hint: "薪资入账与资金余额",
    cls: "is-income",
  },
  {
    label: "转账 / 充值账户",
    sample: "¥1,314.00",
    hint: "账户调拨与储值余额",
    cls: "is-transfer",
  },
  {
    label: "还款 / 理财账户",
    sample: "¥2,480.00",
    hint: "归还欠款与理财配置",
    cls: "is-repay",
  },
];

const changelogItems = [
  "新增「资金 / 信用 / 充值 / 理财」四类账户分组展示与收支语义区分",
  "支持「年 / 月 / 日」三视图统计切换、多账本联合勾选及通用标签分析",
  "新增账户独立主货币、汇率维护及「记一笔」多币种自动折算入账",
  "完善分账本一 / 二级分类管理，记账与统计分析实现细粒度下钻联动",
];

const shortcuts = [
  { keys: "1–7", label: "切换页面" },
  { keys: "N", label: "记一笔" },
  { keys: "/", label: "搜索账单" },
  { keys: "H", label: "隐私遮罩" },
];

const tips = [
  "按键盘数字键 1–7 可沿顶部导航顺序快速切页。",
  "点击首页日历任意日期，即可筛选并查看当日全部流水与收支合计。",
  "在「记一笔」切换付款账户时，输入币种会自动跟随该账户的主货币。",
  "在统计页点击环形图任意一级分类，可下钻展开其二级分类构成。",
];
</script>

<template>
  <WalletPage
    title="关于"
    description="胡桃记账本 · 轻量、清透的个人财务与日常记账工作台"
    :scope="isMockMode ? '本地演示模式' : 'SQLite 本地账本'"
  >
    <!-- 顶部总览区：品牌标识 + 突出版本号 + 细线统计条 -->
    <section class="about-hero">
      <div class="hero-main">
        <div class="hero-brand">
          <span class="hero-brand__seal">
            <img src="/fire_logo.png" alt="胡桃记账本徽标" />
          </span>
          <div class="hero-brand__copy">
            <h2>胡桃记账本</h2>
            <p>
              把繁杂的账目拆成清清楚楚的每一天——专注日常记账、多账本分类核算、多币种资产管理与周期预算守护。
            </p>
          </div>
        </div>

        <div class="hero-version">
          <div class="hero-version__head">
            <span class="hero-version__eyebrow">
              <span class="hero-version__dot" aria-hidden="true" />
              <span>当前版本</span>
            </span>
            <span v-if="hasUpdate && latestTag" class="hero-version__badge tnum">
              新版 {{ latestTag }}
            </span>
            <span v-else class="hero-version__tag">
              {{ isMockMode ? "预览版" : "稳定版" }}
            </span>
          </div>
          <strong class="hero-version__num tnum">
            <span class="hero-version__prefix">v</span><span>{{ appVersion }}</span>
          </strong>
          <span class="hero-version__caption">
            {{ isMockMode ? "清瓷账房 · 本地演示环境" : "清瓷账房 · 本地持久化服务" }}
          </span>
        </div>
      </div>

      <div class="stat-strip">
        <div v-for="m in summaryMetrics" :key="m.label" class="stat-cell">
          <div class="stat-cell__label">
            <span class="stat-dot" :class="m.dotCls" />
            <span>{{ m.label }}</span>
          </div>
          <strong class="stat-cell__val tnum">{{ m.value }}</strong>
          <span class="stat-cell__sub">{{ m.sub }}</span>
        </div>
      </div>

      <SystemUpdatePanel v-if="!isMockMode" />
    </section>

    <!-- 主体双栏：左栏能力与色彩约定 / 右栏更新记录与快捷上手 -->
    <div class="about-grid">
      <WalletPanel title="核心能力与视觉约定" subtitle="清瓷极简结构，无多余干扰">
        <div class="capability-grid">
          <div v-for="item in capabilities" :key="item.title" class="capability-item">
            <span class="capability-item__icon" :class="`icon--${item.tone}`">
              <component :is="item.icon" theme="outline" size="16" :stroke-width="3.2" />
            </span>
            <div class="capability-item__body">
              <h3>{{ item.title }}</h3>
              <p>{{ item.desc }}</p>
            </div>
          </div>
        </div>

        <div class="semantic-section">
          <div class="section-eyebrow">
            <span>四色资金流向约定</span>
            <span class="section-eyebrow__sub">全站统一数值语义色，看颜色即可分辨流向</span>
          </div>
          <div class="semantic-strip">
            <div v-for="item in semantics" :key="item.label" class="semantic-cell">
              <div class="semantic-cell__head">
                <span class="semantic-dot" :class="item.cls" />
                <span class="semantic-label">{{ item.label }}</span>
              </div>
              <strong class="semantic-sample tnum" :class="item.cls">{{ item.sample }}</strong>
              <span class="semantic-hint">{{ item.hint }}</span>
            </div>
          </div>
        </div>
      </WalletPanel>

      <WalletPanel title="近期更新与上手">
        <template #actions>
          <span class="changelog-ver-tag tnum">v{{ appVersion }}</span>
        </template>
        <ul class="changelog-list">
          <li v-for="(item, idx) in changelogItems" :key="idx" class="changelog-item">
            <span class="changelog-dot" aria-hidden="true" />
            <span>{{ item }}</span>
          </li>
        </ul>

        <div class="aside-block">
          <div class="section-eyebrow">
            <span>常用快捷键</span>
          </div>
          <div class="shortcut-row">
            <span v-for="s in shortcuts" :key="s.keys" class="shortcut-chip">
              <kbd class="tnum">{{ s.keys }}</kbd>
              <span>{{ s.label }}</span>
            </span>
          </div>
        </div>

        <div class="aside-block">
          <div class="section-eyebrow">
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
          {{ isMockMode ? "，所有记账与统计操作均支持实时交互预览。" : "，账单数据保存在本地 SQLite。" }}
        </p>
      </WalletPanel>
    </div>
  </WalletPage>
</template>

<style scoped lang="scss">
.about-hero {
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  border-radius: var(--ht-radius-xl);
  padding: 24px 26px 22px;
  box-shadow: var(--ht-shadow-card);
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hero-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.hero-brand {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.hero-brand__seal {
  width: 52px;
  height: 52px;
  flex: none;
  border-radius: 14px;
  background: var(--ht-accent-soft);
  border: 1px solid var(--ht-accent-border);
  display: grid;
  place-items: center;

  img {
    width: 32px;
    height: 32px;
    object-fit: contain;
  }
}

.hero-brand__copy {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;

  h2 {
    margin: 0;
    font-family: var(--ht-font-bold);
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--ht-ink);
  }

  p {
    margin: 0;
    max-width: 680px;
    font-size: 13.5px;
    color: var(--ht-ink-secondary);
    line-height: 1.6;
  }
}

.hero-version {
  flex: none;
  min-width: 196px;
  padding: 13px 16px;
  border-radius: 14px;
  background: linear-gradient(135deg, #fffaf8 0%, var(--ht-surface-subtle) 100%);
  border: 1px solid var(--ht-accent-border);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.hero-version__head {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.hero-version__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--ht-ink-secondary);
}

.hero-version__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ht-accent);
  box-shadow: 0 0 0 3px rgba(225, 76, 46, 0.14);
}

.hero-version__tag {
  padding: 1px 7px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-surface);
  border: 1px solid var(--ht-line);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--ht-ink-secondary);
}

.hero-version__num {
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  font-size: 32px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--ht-ink);
}

.hero-version__prefix {
  font-size: 20px;
  font-weight: 700;
  color: var(--ht-accent);
}

.hero-version__badge {
  padding: 2px 8px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-money-expense-bg);
  color: #c24b46;
  font-size: 11px;
  font-weight: 700;
}

.hero-version__caption {
  width: 100%;
  padding-top: 6px;
  border-top: 1px dashed var(--ht-line-strong);
  font-size: 11px;
  color: var(--ht-ink-muted);
}

/* ── 4 列建筑感细线统计条（无套娃圆角框） ── */
.stat-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding-top: 18px;
  border-top: 1px solid var(--ht-line);
}

.stat-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 16px;

  & + & {
    padding-left: 18px;
    border-left: 1px solid var(--ht-line);
  }
}

.stat-cell__label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--ht-ink-secondary);
}

.stat-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;

  &.is-expense { background: var(--ht-money-expense); }
  &.is-income { background: var(--ht-money-income); }
  &.is-transfer { background: var(--ht-money-transfer); }
  &.is-repay { background: var(--ht-money-repay); }
}

.stat-cell__val {
  font-size: 18px;
  font-weight: 700;
  color: var(--ht-ink);
  letter-spacing: -0.02em;
}

.stat-cell__sub {
  font-size: 11.5px;
  color: var(--ht-ink-muted);
}

/* ── 主体双栏（强制左右面板等高对齐） ── */
.about-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(300px, 1fr);
  gap: 18px;
  align-items: stretch;
}

.about-grid :deep(.wallet-panel) {
  height: 100%;
}

.changelog-ver-tag {
  padding: 2px 9px;
  border-radius: var(--ht-radius-pill);
  background: var(--ht-accent-soft);
  border: 1px solid var(--ht-accent-border);
  color: var(--ht-accent);
  font-size: 11.5px;
  font-weight: 700;
}

/* ── 核心能力：紧凑两列清单（无内嵌卡片） ── */
.capability-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 22px;
}

.capability-item {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  min-width: 0;
}

.capability-item__icon {
  width: 30px;
  height: 30px;
  flex: none;
  margin-top: 2px;
  border-radius: 9px;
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

.capability-item__body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;

  h3 {
    margin: 0;
    font-size: 13.5px;
    font-weight: 650;
    color: var(--ht-ink);
  }

  p {
    margin: 0;
    font-size: 12.5px;
    color: var(--ht-ink-secondary);
    line-height: 1.55;
  }
}

/* ── 色彩与数字约定：细线分隔条 ── */
.semantic-section {
  margin-top: auto;
  padding-top: 18px;
  border-top: 1px solid var(--ht-line);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-eyebrow {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
  font-weight: 650;
  color: var(--ht-ink);
}

.section-eyebrow__sub {
  font-size: 11.5px;
  font-weight: 400;
  color: var(--ht-ink-muted);
}

.semantic-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.semantic-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-right: 12px;

  & + & {
    padding-left: 14px;
    border-left: 1px solid var(--ht-line);
  }
}

.semantic-cell__head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.semantic-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: none;

  &.is-expense { background: var(--ht-money-expense); }
  &.is-income { background: var(--ht-money-income); }
  &.is-transfer { background: var(--ht-money-transfer); }
  &.is-repay { background: var(--ht-money-repay); }
}

.semantic-label {
  font-size: 11.5px;
  font-weight: 550;
  color: var(--ht-ink-secondary);
}

.semantic-sample {
  font-size: 16px;
  font-weight: 700;

  &.is-expense { color: var(--ht-money-expense); }
  &.is-income { color: var(--ht-money-income); }
  &.is-transfer { color: var(--ht-money-transfer); }
  &.is-repay { color: var(--ht-money-repay); }
}

.semantic-hint {
  font-size: 11px;
  color: var(--ht-ink-muted);
  line-height: 1.4;
}

/* ── 右栏：更新列表、快捷键与贴士 ── */
.changelog-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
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
  width: 5px;
  height: 5px;
  margin-top: 7px;
  border-radius: 50%;
  background: var(--ht-accent);
  flex: none;
}

.aside-block {
  padding-top: 16px;
  border-top: 1px solid var(--ht-line);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.shortcut-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.shortcut-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--ht-ink-secondary);

  kbd {
    padding: 2px 7px;
    border-radius: 6px;
    border: 1px solid var(--ht-line-strong);
    background: var(--ht-surface-subtle);
    color: var(--ht-ink);
    font-size: 11px;
    font-weight: 650;
  }
}

.tips-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;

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
  margin: auto 0 0;
  padding-top: 14px;
  border-top: 1px solid var(--ht-line);
  font-size: 11.5px;
  color: var(--ht-ink-muted);
  line-height: 1.55;

  strong {
    color: var(--ht-ink-secondary);
  }
}

@media (max-width: 1080px) {
  .about-grid {
    grid-template-columns: 1fr;
  }

  .stat-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 0;
  }

  .stat-cell:nth-child(3) {
    padding-left: 0;
    border-left: 0;
  }

  .semantic-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 0;
  }

  .semantic-cell:nth-child(3) {
    padding-left: 0;
    border-left: 0;
  }
}

@media (max-width: 720px) {
  .about-hero {
    padding: 18px;
  }

  .hero-main {
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
  }

  .hero-version {
    width: 100%;
    min-width: 0;
  }

  .capability-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 480px) {
  .stat-strip,
  .semantic-strip {
    grid-template-columns: 1fr;
    gap: 12px;
  }

  .stat-cell,
  .semantic-cell {
    padding-left: 0 !important;
    padding-right: 0;
    border-left: 0 !important;

    & + & {
      padding-top: 12px;
      border-top: 1px solid var(--ht-line);
    }
  }
}
</style>
