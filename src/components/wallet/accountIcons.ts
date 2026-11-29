export interface AccountIconPreset {
  icon: string;
  label: string;
  group: string;
}

export const accountIconGroups: { group: string; items: AccountIconPreset[] }[] = [
  {
    group: "主流银行",
    items: [
      { icon: "#icon-zhaoshangyinhang", label: "招商银行", group: "主流银行" },
      { icon: "#icon-gongshangyinhang", label: "工商银行", group: "主流银行" },
      { icon: "#icon-jiansheyinhang", label: "建设银行", group: "主流银行" },
      { icon: "#icon-nonghang", label: "农业银行", group: "主流银行" },
      { icon: "#icon-zhongguoyinhang", label: "中国银行", group: "主流银行" },
      { icon: "#icon-jiaotongyinhang", label: "交通银行", group: "主流银行" },
      { icon: "#icon-zhongxinyinhang", label: "中信银行", group: "主流银行" },
      { icon: "#icon-pufayinhang", label: "浦发银行", group: "主流银行" },
      { icon: "#icon-xingyeyinhang", label: "兴业银行", group: "主流银行" },
      { icon: "#icon-pinganyinhang", label: "平安银行", group: "主流银行" },
      { icon: "#icon-guangfayinhang", label: "广发银行", group: "主流银行" },
      { icon: "#icon-zhongguominshengyinhang", label: "民生银行", group: "主流银行" },
      { icon: "#icon-guangdayinhang-", label: "光大银行", group: "主流银行" },
      { icon: "#icon-huaxiayinhang", label: "华夏银行", group: "主流银行" },
      { icon: "#icon-zhongguoyouzhengchuxuyinhang", label: "邮储银行", group: "主流银行" },
      { icon: "#icon-beijingyinhang", label: "北京银行", group: "主流银行" },
      { icon: "#icon-shanghaiyinhang", label: "上海银行", group: "主流银行" },
      { icon: "#icon-jiangsuyinhang", label: "江苏银行", group: "主流银行" },
      { icon: "#icon-ningboyinhang", label: "宁波银行", group: "主流银行" },
      { icon: "#icon-nanjingyinhang", label: "南京银行", group: "主流银行" },
    ],
  },
  {
    group: "支付与钱包",
    items: [
      { icon: "#icon-weixin", label: "微信钱包", group: "支付与钱包" },
      { icon: "#acc-alipay", label: "支付宝", group: "支付与钱包" },
      { icon: "#acc-unionpay", label: "银联云闪付", group: "支付与钱包" },
      { icon: "#acc-wallet", label: "综合电子钱包", group: "支付与钱包" },
      { icon: "#acc-cash", label: "现金账户", group: "支付与钱包" },
    ],
  },
  {
    group: "信用卡与分期",
    items: [
      { icon: "#acc-creditcard", label: "通用信用卡", group: "信用卡与分期" },
      { icon: "#acc-visa", label: "Visa 卡", group: "信用卡与分期" },
      { icon: "#acc-mastercard", label: "Mastercard", group: "信用卡与分期" },
      { icon: "#acc-huabei", label: "蚂蚁花呗", group: "信用卡与分期" },
      { icon: "#acc-baitiao", label: "京东白条", group: "信用卡与分期" },
      { icon: "#icon-duizhangdan", label: "贷款/账单", group: "信用卡与分期" },
    ],
  },
  {
    group: "理财与股票",
    items: [
      { icon: "#acc-stock", label: "同花顺/股票", group: "理财与股票" },
      { icon: "#acc-fund", label: "基金定投", group: "理财与股票" },
      { icon: "#acc-yuebao", label: "支付宝余额宝", group: "理财与股票" },
      { icon: "#acc-gold", label: "黄金贵金属", group: "理财与股票" },
      { icon: "#acc-deposit", label: "定期存单", group: "理财与股票" },
      { icon: "#acc-broker", label: "港美股券商", group: "理财与股票" },
    ],
  },
  {
    group: "充值与交通",
    items: [
      { icon: "#acc-metrocard", label: "地铁交通卡", group: "充值与交通" },
      { icon: "#acc-campuscard", label: "校园/食堂卡", group: "充值与交通" },
      { icon: "#acc-giftcard", label: "商超礼品卡", group: "充值与交通" },
      { icon: "#acc-vipcard", label: "会员储值卡", group: "充值与交通" },
    ],
  },
];

export const allAccountIconPresets: AccountIconPreset[] = accountIconGroups.flatMap(
  (g) => g.items
);

const accountSymbolsMarkup = `
<svg xmlns="http://www.w3.org/2000/svg" id="hutao-account-svg-sprite" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;">
  <symbol id="acc-alipay" viewBox="0 0 48 48">
    <circle cx="24" cy="24" r="22" fill="#FFFFFF" />
    <path d="M24 0C37.2548 0 48 10.7452 48 24C48 37.2548 37.2548 48 24 48C10.7452 48 0 37.2548 0 24C0 10.7452 10.7452 0 24 0ZM24 4.36364C13.1551 4.36364 4.36364 13.1551 4.36364 24C4.36364 34.8449 13.1551 43.6364 24 43.6364C30.7379 43.6364 36.6832 40.2427 40.2199 35.0715C38.7865 34.647 36.4967 33.9121 33.537 32.6689C32.3002 32.1494 30.4531 31.3299 27.9958 30.2104C25.0556 33.1735 20.769 36 16.1742 36C12.9855 35.9844 7.63636 34.3728 7.63636 29.3458C7.63636 24.3188 12.5923 23.1225 15.8076 23.1225C17.7535 23.1225 21.1973 24.1964 26.1389 26.3443L26.2149 26.3741C27.5413 24.7514 28.4513 22.867 28.9459 20.7208L29.0455 20.2571L20.3944 20.2571C19.0841 20.257 17.6773 20.2569 16.1742 20.2568V17.9371L22.032 17.9367V15.0371L13.8306 15.0375V13.2977L22.032 13.2971L22.033 9.81818H26.72L26.7196 13.2971L36.0941 13.2977V15.0375L26.7196 15.0371V17.9367L34.2059 17.9371C34.0959 18.661 33.9722 19.3186 33.8347 19.91L33.7506 20.2568C33.4061 21.5023 32.6313 23.3162 31.4262 25.6986C31.1062 26.3312 30.6437 27.0626 30.0599 27.838C31.904 28.5215 33.771 29.1844 35.6605 29.8275C38.1068 30.6601 40.2216 31.3339 42.005 31.8487C43.0543 29.445 43.6364 26.7905 43.6364 24C43.6364 13.1551 34.8449 4.36364 24 4.36364ZM10.3154 28.5436C10.3154 31.7418 17.0047 33.0159 22.4246 29.6497C23.0347 29.2707 23.6048 28.8664 24.1348 28.4369L24.1166 28.4286L23.69 28.1665C20.308 26.1089 17.6806 24.9932 15.8076 24.8194C14.0892 24.66 10.3154 25.3455 10.3154 28.5436ZM29.0455 20.2568L29.0455 20.2571L31.2536 20.2574L29.0455 20.2568Z" fill="#1677FF" />
  </symbol>

  <symbol id="acc-unionpay" viewBox="0 0 24 24">
    <path d="M5.5 5h6l-3 14h-6l3-14Z" fill="#E21836" />
    <path d="M11 5h5.5l-3 14H8l3-14Z" fill="#00447C" />
    <path d="M16 5h5.5l-3 14H13l3-14Z" fill="#007B84" />
    <path d="M7 10.5h9.5M8.5 13.8h7.5" stroke="#FFFFFF" stroke-width="1.35" stroke-linecap="round" />
  </symbol>

  <symbol id="acc-wallet" viewBox="0 0 24 24">
    <rect x="2.5" y="5" width="19" height="14" rx="3.2" fill="#E14C2E" />
    <path d="M14.5 10h7v4h-7a2 2 0 1 1 0-4Z" fill="#FFF3EE" />
    <circle cx="15" cy="12" r="1" fill="#E14C2E" />
  </symbol>

  <symbol id="acc-cash" viewBox="0 0 24 24">
    <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" fill="#10B981" />
    <circle cx="12" cy="12" r="3.4" fill="#ECFDF5" />
    <path d="M10.7 10.4 12 12l1.3-1.6M10.5 12.2h3M10.5 13.6h3M12 12v2.4" stroke="#059669" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" />
  </symbol>

  <symbol id="acc-creditcard" viewBox="0 0 24 24">
    <rect x="2" y="4.5" width="20" height="15" rx="3" fill="#4F46E5" />
    <rect x="2" y="8" width="20" height="3" fill="#312E81" />
    <rect x="5" y="13.5" width="5" height="2.4" rx="0.8" fill="#FDE68A" />
    <path d="M13 14.7h6" stroke="#C7D2FE" stroke-width="1.6" stroke-linecap="round" />
  </symbol>

  <symbol id="acc-visa" viewBox="0 0 24 24">
    <rect x="2" y="4.5" width="20" height="15" rx="3" fill="#1A1F71" />
    <path d="M5.5 9.2h2.2l1.6 5.6 2-5.6h2.1l-3 6.8H8.3l-1.7-5.1-1.3-.4.2-1.3Z" fill="#FFFFFF" />
    <path d="M14.6 9.2h1.9l-1.2 6.8h-1.9l1.2-6.8Z" fill="#F7B600" />
    <path d="M17.2 14.8c.5.3 1.2.4 1.8.4.8 0 1.2-.3 1.2-.8 0-.4-.3-.7-1.1-1-.9-.4-1.5-.9-1.5-1.8 0-1.2 1-2.2 2.7-2.2.7 0 1.3.1 1.7.3l-.3 1.3c-.4-.2-.9-.3-1.4-.3-.7 0-1.1.3-1.1.7s.4.6 1.1.9c1 .4 1.5 1 1.5 1.9 0 1.3-1 2.2-2.9 2.2-.8 0-1.5-.2-1.9-.4l.2-1.2Z" fill="#FFFFFF" />
  </symbol>

  <symbol id="acc-mastercard" viewBox="0 0 24 24">
    <rect x="2" y="4.5" width="20" height="15" rx="3" fill="#1F2937" />
    <circle cx="9.6" cy="12" r="4.6" fill="#EB001B" />
    <circle cx="14.4" cy="12" r="4.6" fill="#F79E1B" fill-opacity="0.92" />
  </symbol>

  <symbol id="acc-huabei" viewBox="0 0 24 24">
    <rect x="2.5" y="3.5" width="19" height="17" rx="4.5" fill="#1677FF" />
    <path d="M7.5 8.5h9M12 6.8v2.6M8.5 13h7c-.4 2.4-1.7 3.8-3.5 4.6-1.8-.8-3.1-2.2-3.5-4.6Z" fill="none" stroke="#FFFFFF" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
  </symbol>

  <symbol id="acc-baitiao" viewBox="0 0 24 24">
    <rect x="2.5" y="3.5" width="19" height="17" rx="4.5" fill="#E1251B" />
    <path d="M7.5 15.5V9.2h3.6c1.5 0 2.4.7 2.4 1.8 0 .8-.5 1.3-1.2 1.5.9.2 1.5.8 1.5 1.7 0 1.2-1 1.9-2.6 1.9H7.5Zm2-3.9h1.4c.6 0 1-.3 1-.7 0-.5-.4-.7-1-.7H9.5v1.4Zm0 2.7h1.6c.7 0 1.1-.3 1.1-.8s-.4-.8-1.1-.8H9.5v1.6Z" fill="#FFFFFF" />
    <circle cx="16.8" cy="15.2" r="1.2" fill="#FDE68A" />
  </symbol>

  <symbol id="acc-stock" viewBox="0 0 24 24">
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#E61E19" />
    <path d="M6.5 17.5v-3M10.5 17.5v-4.5M14.5 17.5V12" stroke="#FFFFFF" stroke-opacity="0.36" stroke-width="2.1" stroke-linecap="round" />
    <path d="m5.8 14.8 4-4.2 2.8 2.4 5.4-6.2" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M14.3 6.8H18v3.7" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
  </symbol>

  <symbol id="acc-fund" viewBox="0 0 24 24">
    <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#EEF2FF" stroke="#C7D2FE" stroke-width="1.2" />
    <path d="M12 6.2a5.8 5.8 0 1 0 5.8 5.8H12V6.2Z" fill="#6366F1" />
    <path d="M13.5 5a5.8 5.8 0 0 1 5.5 5.5h-5.5V5Z" fill="#38BDF8" />
  </symbol>

  <symbol id="acc-yuebao" viewBox="0 0 24 24">
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#FF5A2C" />
    <path d="M6.2 10.6c0 3.7 2.5 5.9 5.8 5.9s5.8-2.2 5.8-5.9c0-1.1-.7-1.6-1.7-1.6-.9 0-1.6.5-2.1.5h-4c-.5 0-1.2-.5-2.1-.5-1 0-1.7.5-1.7 1.6Z" fill="#FFFFFF" />
    <circle cx="12" cy="8.2" r="2.7" fill="#FFF7ED" />
    <circle cx="12" cy="8.2" r="0.95" fill="#FF5A2C" />
    <circle cx="18.2" cy="18.2" r="4.3" fill="#1677FF" stroke="#FFFFFF" stroke-width="1.2" />
    <path d="M16.5 17.5h3.4M18.2 16.2v1.3M16.7 19.3h2.9" stroke="#FFFFFF" stroke-width="1.05" stroke-linecap="round" />
  </symbol>

  <symbol id="acc-gold" viewBox="0 0 24 24">
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#2B2318" />
    <path d="M5.2 15.8 7.6 10h6.6l2.4 5.8H5.2Z" fill="#F59E0B" />
    <path d="M7.6 10h6.6l-1.4 2.4H8.9L7.6 10Z" fill="#FDE68A" />
    <path d="M14.2 10l2.4 5.8h2.2L16.3 10h-2.1Z" fill="#D97706" />
    <path d="M17.5 5.2v3M16 6.7h3" stroke="#FEF08A" stroke-width="1.4" stroke-linecap="round" />
  </symbol>

  <symbol id="acc-deposit" viewBox="0 0 24 24">
    <rect x="2.5" y="3.5" width="19" height="17" rx="3.8" fill="#059669" />
    <rect x="6" y="7" width="12" height="10" rx="2" fill="none" stroke="#D1FAE5" stroke-width="1.5" />
    <circle cx="12" cy="12" r="2.3" fill="#ECFDF5" />
    <path d="M12 9.7v4.6M9.7 12h4.6" stroke="#059669" stroke-width="1.2" stroke-linecap="round" />
  </symbol>

  <symbol id="acc-broker" viewBox="0 0 24 24">
    <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#1D4ED8" />
    <circle cx="12" cy="12" r="6" fill="none" stroke="#93C5FD" stroke-width="1.3" />
    <path d="m7.5 14.5 3-3.2 2.4 2 3.8-4.3" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M14.3 9h2.4v2.4" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
  </symbol>

  <symbol id="acc-metrocard" viewBox="0 0 24 24">
    <rect x="2" y="4.5" width="20" height="15" rx="3" fill="#0284C7" />
    <rect x="6" y="7.5" width="8" height="7" rx="1.6" fill="#FFFFFF" />
    <path d="M6 11h8" stroke="#0284C7" stroke-width="1.2" />
    <circle cx="8" cy="13" r="0.8" fill="#0284C7" />
    <circle cx="12" cy="13" r="0.8" fill="#0284C7" />
    <path d="m7.5 14.5-1 2M12.5 14.5l1 2" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" />
    <path d="M16.4 9.5a3.5 3.5 0 0 1 0 5M18.3 8.2a5.5 5.5 0 0 1 0 7.6" fill="none" stroke="#BAE6FD" stroke-width="1.3" stroke-linecap="round" />
  </symbol>

  <symbol id="acc-campuscard" viewBox="0 0 24 24">
    <rect x="2" y="4.5" width="20" height="15" rx="3" fill="#4F46E5" />
    <circle cx="8.5" cy="10.8" r="2.1" fill="#FFFFFF" />
    <path d="M5.5 15.8c.5-1.5 1.7-2.2 3-2.2s2.5.7 3 2.2" fill="none" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" />
    <path d="M14 10h4.5M14 13h3.2" stroke="#C7D2FE" stroke-width="1.6" stroke-linecap="round" />
  </symbol>

  <symbol id="acc-giftcard" viewBox="0 0 24 24">
    <rect x="2" y="4.5" width="20" height="15" rx="3" fill="#DB2777" />
    <path d="M2 11h20M9 4.5v15" stroke="#FBCFE8" stroke-width="1.8" />
    <path d="M9 11c-1.8 0-2.5-1.7-1.4-2.6 1-.8 2.2.7 1.4 2.6Zm0 0c1.8 0 2.5-1.7 1.4-2.6-1-.8-2.2.7-1.4 2.6Z" fill="#FFFFFF" />
  </symbol>

  <symbol id="acc-vipcard" viewBox="0 0 24 24">
    <rect x="2" y="4.5" width="20" height="15" rx="3" fill="#D97706" />
    <path d="m6.5 14.5 1.2-5 4.3 2.7 4.3-2.7 1.2 5h-11Z" fill="#FEF3C7" />
    <path d="M7 16.5h10" stroke="#FDE68A" stroke-width="1.5" stroke-linecap="round" />
  </symbol>
</svg>
`;

export function ensureAccountSpriteMounted() {
  if (typeof document === "undefined") return;
  if (document.getElementById("hutao-account-svg-sprite")) return;
  const host = document.createElement("div");
  host.innerHTML = accountSymbolsMarkup.trim();
  const svg = host.firstElementChild;
  if (svg) {
    document.body.appendChild(svg);
  }
}
