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
  {
    group: "应收应付往来",
    items: [
      { icon: "#acc-person", label: "个人往来", group: "应收应付往来" },
      { icon: "#acc-deposit-shield", label: "服务押金", group: "应收应付往来" },
      { icon: "#acc-reimburse", label: "报销代垫", group: "应收应付往来" },
      { icon: "#acc-handshake", label: "约定借条", group: "应收应付往来" },
      { icon: "#acc-company", label: "机构商户", group: "应收应付往来" },
    ],
  },
];

export const allAccountIconPresets: AccountIconPreset[] = accountIconGroups.flatMap(
  (g) => g.items
);
