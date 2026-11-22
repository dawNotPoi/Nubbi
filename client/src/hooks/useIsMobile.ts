import { useEffect, useState } from "react";

const MOBILE_QUERY = "(max-width: 767px)";

/** @returns 当前浏览器是否位于移动端断点内。 */
const getMatches = (): boolean => window.matchMedia(MOBILE_QUERY).matches;

/** @returns 随浏览器视口变化更新的移动端布局状态。 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(getMatches);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(media.matches);

    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return isMobile;
}
