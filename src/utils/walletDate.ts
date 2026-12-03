import { isMockMode } from "@/mock";

const shanghaiDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" });

export function walletToday() {
  return isMockMode ? "2026-11-29" : shanghaiDate.format(new Date());
}
