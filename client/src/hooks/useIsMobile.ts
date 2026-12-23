import { useEffect, useState } from "react";

/** 与布局的 768px 断点互补，覆盖缩放产生的非整数视口宽度。 */
export const MOBILE_QUERY = "(width < 768px)";

/**
 * @returns 当前浏览器是否位于移动端断点内。
 */
const getMatches = (): boolean => window.matchMedia(MOBILE_QUERY).matches;

/**
 * @returns 随浏览器视口变化更新的移动端布局状态。
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(getMatches);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    /**
     * 在媒体查询结果改变时同步现有布局标记。
     * @returns 无返回值。
     */
    const update = () => setIsMobile(media.matches);

    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return isMobile;
}
