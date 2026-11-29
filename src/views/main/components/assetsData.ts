import { utils } from "@/utils/utils";
interface IAssets {
    path: string;//logo地址
    name: string; //名称
    remark: string; //备注
    type: "电子钱包" | "储蓄卡";
    balance: number;//余额
}

//菜单配置
export function assetsList() {
    const accounts: IAssets[] = [
        {
            path: "#icon-weixin",
            name: "微信钱包",
            remark: "胡堂主",
            type: "电子钱包",
            balance: 20123
        },
        {
            path: "#icon-zhaoshangyinhang",
            name: "招商银行",
            remark: "储蓄卡 3935",
            type: "储蓄卡",
            balance: 54925.88
        },
        {
            path: "#icon-zhongxinyinhang",
            name: "中信银行",
            remark: "储蓄卡 6423",
            type: "储蓄卡",
            balance: 21312
        }
    ];
    return {
        assetsData: accounts.map(account => ({ ...account, money: utils.formatMoney(account.balance) }))
    };
}
