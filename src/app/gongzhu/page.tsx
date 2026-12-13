import Table from "./Table";
import "@fontsource-variable/noto-serif-sc";
import "@fontsource/ma-shan-zheng";
import "./table.css";

export const metadata = {
  title: "311 宿舍拱猪 · 壹阳",
  description: "四人拱猪，单人练习或邀请好友同桌。按 311 宿舍规则自动发牌、卖牌与计分。",
  icons: { icon: "/gongzhu.svg" },
  alternates: { canonical: "https://www.yeagerzhao.com/gongzhu" },
};
export default function Page() {
  return <html lang="zh-CN"><body><Table /></body></html>;
}
