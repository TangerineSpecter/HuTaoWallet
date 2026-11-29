import { MONEY_COLORS } from "@/styles/moneyColors";

export interface CategoryIconPreset {
  icon: string;
  label: string;
  group: string;
}

export const categoryIconGroups: { group: string; items: CategoryIconPreset[] }[] = [
  {
    group: "餐饮美食",
    items: [
      { icon: "#icon-canyin", label: "正餐米饭", group: "餐饮美食" },
      { icon: "#icon-xiawucha", label: "咖啡茶饮", group: "餐饮美食" },
      { icon: "#icon-zaocan", label: "早餐吐司", group: "餐饮美食" },
      { icon: "#cat-noodle", label: "面食快餐", group: "餐饮美食" },
      { icon: "#cat-fruit", label: "水果生鲜", group: "餐饮美食" },
      { icon: "#cat-cake", label: "甜品零食", group: "餐饮美食" },
    ],
  },
  {
    group: "居家日常",
    items: [
      { icon: "#icon-chuang", label: "房租住宿", group: "居家日常" },
      { icon: "#icon-xiyuyongpin", label: "洗护日用", group: "居家日常" },
      { icon: "#cat-bolt", label: "水电燃气", group: "居家日常" },
      { icon: "#cat-home", label: "物业家居", group: "居家日常" },
      { icon: "#cat-clean", label: "清洁家政", group: "居家日常" },
      { icon: "#cat-tools", label: "居家维修", group: "居家日常" },
    ],
  },
  {
    group: "交通出行",
    items: [
      { icon: "#cat-metro", label: "地铁站点", group: "交通出行" },
      { icon: "#cat-subway", label: "地铁列车", group: "交通出行" },
      { icon: "#cat-bus", label: "公交巴士", group: "交通出行" },
      { icon: "#cat-hsr", label: "高铁动车", group: "交通出行" },
      { icon: "#icon-chuzuche", label: "打车出行", group: "交通出行" },
      { icon: "#cat-bike", label: "单车骑行", group: "交通出行" },
      { icon: "#cat-parking", label: "停车高速", group: "交通出行" },
      { icon: "#cat-plane", label: "机票航旅", group: "交通出行" },
      { icon: "#cat-fuel", label: "加油充电", group: "交通出行" },
      { icon: "#icon-hanglijicun", label: "旅行箱包", group: "交通出行" },
      { icon: "#cat-compass", label: "景区游玩", group: "交通出行" },
    ],
  },
  {
    group: "娱乐社交",
    items: [
      { icon: "#icon-youxi", label: "游戏充值", group: "娱乐社交" },
      { icon: "#cat-film", label: "影音会员", group: "娱乐社交" },
      { icon: "#cat-music", label: "演出音乐", group: "娱乐社交" },
      { icon: "#cat-sport", label: "运动健身", group: "娱乐社交" },
      { icon: "#cat-gift", label: "礼金社交", group: "娱乐社交" },
      { icon: "#cat-camera", label: "摄影潮玩", group: "娱乐社交" },
    ],
  },
  {
    group: "宠物与消费",
    items: [
      { icon: "#icon-chongwu", label: "宠物生活", group: "宠物与消费" },
      { icon: "#cat-clothes", label: "服饰鞋包", group: "宠物与消费" },
      { icon: "#cat-bag", label: "商超百货", group: "宠物与消费" },
      { icon: "#cat-med", label: "医疗健康", group: "宠物与消费" },
      { icon: "#icon-WiFi", label: "宽带通信", group: "宠物与消费" },
      { icon: "#cat-phone", label: "话费数码", group: "宠物与消费" },
    ],
  },
  {
    group: "收入与理财",
    items: [
      { icon: "#icon-chongqianbao", label: "薪资入账", group: "收入与理财" },
      { icon: "#icon-duizhangdan", label: "账单报销", group: "收入与理财" },
      { icon: "#cat-stock", label: "股票红利", group: "收入与理财" },
      { icon: "#cat-fund", label: "基金收益", group: "收入与理财" },
      { icon: "#cat-trend", label: "理财收益", group: "收入与理财" },
      { icon: "#cat-award", label: "绩效奖金", group: "收入与理财" },
      { icon: "#cat-briefcase", label: "兼职咨询", group: "收入与理财" },
      { icon: "#cat-book", label: "稿费知识", group: "收入与理财" },
    ],
  },
];

export const allCategoryIconPresets: CategoryIconPreset[] = categoryIconGroups.flatMap(
  (g) => g.items
);

const extraSymbolsMarkup = `
<svg xmlns="http://www.w3.org/2000/svg" id="hutao-category-svg-sprite" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;">
  <defs>
    <filter id="cat-tone-neutral" color-interpolation-filters="sRGB">
      <feFlood flood-color="${MONEY_COLORS.neutralIcon}" />
      <feComposite in2="SourceGraphic" operator="in" />
    </filter>
    <filter id="cat-tone-expense" color-interpolation-filters="sRGB">
      <feFlood flood-color="${MONEY_COLORS.expense}" />
      <feComposite in2="SourceGraphic" operator="in" />
    </filter>
    <filter id="cat-tone-income" color-interpolation-filters="sRGB">
      <feFlood flood-color="${MONEY_COLORS.income}" />
      <feComposite in2="SourceGraphic" operator="in" />
    </filter>
    <filter id="cat-tone-transfer" color-interpolation-filters="sRGB">
      <feFlood flood-color="${MONEY_COLORS.transfer}" />
      <feComposite in2="SourceGraphic" operator="in" />
    </filter>
    <filter id="cat-tone-repay" color-interpolation-filters="sRGB">
      <feFlood flood-color="${MONEY_COLORS.repay}" />
      <feComposite in2="SourceGraphic" operator="in" />
    </filter>
  </defs>

  <symbol id="cat-noodle" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 12h16a8 8 0 0 1-16 0Z" />
    <path d="M8 20h8" />
    <path d="M7 12V5l13-1" />
    <path d="M11 12V6.5" />
    <path d="M15 12V6" />
  </symbol>

  <symbol id="cat-fruit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 7c-3.5 0-6 2.7-6 6.4 0 3.6 2.3 6.6 5.2 6.6 1 0 1.4-.3 1.8-.3s.8.3 1.8.3c2.9 0 5.2-3 5.2-6.6C20 9.7 17.5 7 14 7h-2Z" />
    <path d="M12 7c0-2 1-3.5 2.5-4" />
    <path d="M12 5.5C10.8 4.2 9.2 4 8 4.5" />
  </symbol>

  <symbol id="cat-cake" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 14h16v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5Z" />
    <path d="M4 14c0-2.2 1.8-4 4-4h8c2.2 0 4 1.8 4 4" />
    <path d="M12 10V6" />
    <circle cx="12" cy="4.5" r="1.5" />
  </symbol>

  <symbol id="cat-bolt" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M13 2 5 14h6l-1 8 9-12h-6l0-8Z" />
  </symbol>

  <symbol id="cat-home" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5.5 8.5V20h13V8.5" />
    <path d="M9.5 20v-5.5h5V20" />
  </symbol>

  <symbol id="cat-clean" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="m14 3 4 4-9.5 9.5a2.1 2.1 0 0 1-3 0l-1-1a2.1 2.1 0 0 1 0-3L14 3Z" />
    <path d="m11.5 5.5 4 4" />
    <path d="M18 14v4m-2-2h4" />
  </symbol>

  <symbol id="cat-tools" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.2-2.2 1.8-3.4Z" />
  </symbol>

  <symbol id="cat-metro" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M7.5 16V8l4.5 4.8L16.5 8v8" />
  </symbol>

  <symbol id="cat-subway" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <rect x="5" y="3" width="14" height="14" rx="3" />
    <path d="M5 11h14" />
    <circle cx="8.5" cy="14" r="1" />
    <circle cx="15.5" cy="14" r="1" />
    <path d="m8 17-2 4m10-4 2 4" />
  </symbol>

  <symbol id="cat-bus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <rect x="4" y="4" width="16" height="13" rx="2.5" />
    <path d="M4 11h16M7 17v2.5M17 17v2.5" />
    <circle cx="7.5" cy="14" r="1" />
    <circle cx="16.5" cy="14" r="1" />
  </symbol>

  <symbol id="cat-hsr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 15h14c2 0 3.5-1.2 3.5-2.8 0-1.9-2.2-4.2-6-4.2H4v7Z" />
    <path d="M4 11.5h15.5M4 18.5h17" />
  </symbol>

  <symbol id="cat-bike" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="6.5" cy="16.5" r="3.5" />
    <circle cx="17.5" cy="16.5" r="3.5" />
    <path d="m10 16.5 3.5-6h3.5l1.5 6M9 9.5h3l2 4" />
  </symbol>

  <symbol id="cat-parking" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
    <path d="M9.5 16.5V7.8h3.4a2.6 2.6 0 0 1 0 5.2H9.5" />
  </symbol>

  <symbol id="cat-plane" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5Z" />
  </symbol>

  <symbol id="cat-fuel" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14H4Z" />
    <path d="M3 20h13" />
    <path d="M7 8h5v4H7z" />
    <path d="M15 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0v-6l-2-2" />
  </symbol>

  <symbol id="cat-compass" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="9" />
    <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" />
  </symbol>

  <symbol id="cat-film" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="m10 9.5 5 2.5-5 2.5v-5Z" />
  </symbol>

  <symbol id="cat-music" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M9 18V5l10-2v13" />
    <circle cx="6.5" cy="18" r="2.5" />
    <circle cx="16.5" cy="16" r="2.5" />
  </symbol>

  <symbol id="cat-sport" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6.5 6.5v11M17.5 6.5v11M4 9v6M20 9v6M6.5 12h11" />
  </symbol>

  <symbol id="cat-gift" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="8" width="18" height="4" rx="1" />
    <path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8" />
    <path d="M12 8v13" />
    <path d="M12 8H8.5a2 2 0 1 1 0-4C10.5 4 12 8 12 8Zm0 0h3.5a2 2 0 1 0 0-4C13.5 4 12 8 12 8Z" />
  </symbol>

  <symbol id="cat-camera" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" />
    <circle cx="12" cy="12.5" r="3.2" />
  </symbol>

  <symbol id="cat-clothes" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="m16 4 4 3-2 4-2-1v10H8V10l-2 1-2-4 4-3a4 4 0 0 0 8 0Z" />
  </symbol>

  <symbol id="cat-bag" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 8h12l1 12H5L6 8Z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </symbol>

  <symbol id="cat-med" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="6" width="18" height="14" rx="2.5" />
    <path d="M9 6V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V6" />
    <path d="M12 10v6M9 13h6" />
  </symbol>

  <symbol id="cat-phone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
    <path d="M11 18h2" />
  </symbol>

  <symbol id="cat-stock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M7 5v14M12 4v15M17 6v13" />
    <rect x="5.5" y="9" width="3" height="6" rx="0.8" fill="currentColor" stroke="none" />
    <rect x="10.5" y="6.5" width="3" height="7" rx="0.8" fill="currentColor" stroke="none" />
    <rect x="15.5" y="8" width="3" height="5.5" rx="0.8" fill="currentColor" stroke="none" />
  </symbol>

  <symbol id="cat-fund" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 4a8 8 0 1 0 8 8h-8V4Z" />
    <path d="M14.5 2.8A8 8 0 0 1 21.2 9.5h-6.7V2.8Z" />
  </symbol>

  <symbol id="cat-trend" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="m3 17 6-6 4 4 8-8" />
    <path d="M15 7h6v6" />
  </symbol>

  <symbol id="cat-award" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="9" r="5.5" />
    <path d="m9 13.8-1 7.2 4-2.2 4 2.2-1-7.2" />
  </symbol>

  <symbol id="cat-briefcase" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <path d="M3 13h18" />
  </symbol>

  <symbol id="cat-book" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19v18H6.5a2.5 2.5 0 0 0-2.5 2.5Z" />
    <path d="M8 6h7" />
  </symbol>
</svg>
`;

export function ensureCategorySpriteMounted() {
  if (typeof document === "undefined") return;
  if (document.getElementById("hutao-category-svg-sprite")) return;
  const host = document.createElement("div");
  host.innerHTML = extraSymbolsMarkup.trim();
  const svg = host.firstElementChild;
  if (svg) {
    document.body.appendChild(svg);
  }
}
