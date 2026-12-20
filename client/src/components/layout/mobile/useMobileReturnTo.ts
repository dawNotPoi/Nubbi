import { isSafeInternalPath } from "@/utils/routes";
import { useLocation } from "react-router-dom";

/**
 * 路由状态可能来自历史记录，先检查值的类型和站内格式，避免错误数据或反斜杠路径。
 * @param fallback 直接访问或来源无效时使用的站内路径。
 * @returns 当前手机二级页面可安全返回的地址。
 */
export function useMobileReturnTo(fallback: string): string {
  const location = useLocation();
  const candidate: unknown = location.state?.mobileReturnTo;
  return typeof candidate === "string" &&
    isSafeInternalPath(candidate) &&
    !/[\\\t\r\n]/.test(candidate)
    ? candidate
    : fallback;
}
