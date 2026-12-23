import { mobileBottomNavHiddenAtom } from "@/store/atom/common";
import { useSetAtom } from "jotai";
import { useLayoutEffect, useState } from "react";

type ListSource = "browse" | "search";
type ListIntent = { mode: ListSource } | { mode: "selection"; source: ListSource };

interface MobileListModeOptions {
  initialSearch: boolean;
  selectedCount: number;
}

interface MobileListMode {
  mode: ListIntent["mode"];
  /** 选择时仍展示进入前的列表，搜索词为空时也能返回搜索。 */
  source: ListSource;
  enterSearch: () => void;
  exitSearch: () => void;
  enterSelection: () => void;
  exitSelection: () => void;
}

/**
 * 仅记录用户的模式切换意图，有效选择由业务控制器提供。选空后直接回到原列表。
 * @param options 初始搜索状态与当前可操作的选中数量。
 * @returns 互斥的显示模式、列表来源与切换动作，退出模式不会清空业务数据。
 */
export function useMobileListMode({
  initialSearch,
  selectedCount,
}: MobileListModeOptions): MobileListMode {
  const [intent, setIntent] = useState<ListIntent>({ mode: initialSearch ? "search" : "browse" });
  const source = intent.mode === "selection" ? intent.source : intent.mode;
  const mode = selectedCount > 0 ? intent.mode : source;
  const hideNavigation = mode !== "browse";
  const setNavigationHidden = useSetAtom(mobileBottomNavHiddenAtom);

  // 在浏览器绘制前同步外壳。搜索与选择互切时保持隐藏，离开页面时释放。
  useLayoutEffect(() => {
    if (!hideNavigation) return;
    setNavigationHidden(true);
    return () => setNavigationHidden(false);
  }, [hideNavigation, setNavigationHidden]);

  return {
    mode,
    source,
    enterSearch: () => setIntent({ mode: "search" }),
    exitSearch: () => setIntent({ mode: "browse" }),
    enterSelection: () => setIntent({ mode: "selection", source }),
    exitSelection: () => setIntent({ mode: source }),
  };
}
