import { routes } from "@/utils/routes";
import { matchPath } from "react-router-dom";

/** 移动端具有一级底部导航的页面身份。 */
export type MobilePrimaryRoute = "home" | "notes" | "files";

/**
 * 让导航显示与选中态遵循路由本身的尾斜杠、大小写和文件子路径匹配规则。
 * @param pathname 当前 URL 的路径部分。
 * @returns 一级页面身份，二级页面或未知路径返回 null。
 */
export function getMobilePrimaryRoute(pathname: string): MobilePrimaryRoute | null {
  if (matchPath(routes.home, pathname)) return "home";
  if (matchPath(routes.noteLib, pathname)) return "notes";
  if (matchPath(`${routes.file}/*`, pathname)) return "files";
  return null;
}
