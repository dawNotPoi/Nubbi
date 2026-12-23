import type { Editor } from "@tiptap/react";
import type { ReactElement } from "react";
import DesktopHeadingRail from "./DesktopHeadingRail";
import MobileHeadingSheet from "./MobileHeadingSheet";
import { useHeadingNavigation } from "./useHeadingNavigation";

/**
 * 每次只挂载一种目录交互，复用同一份标题提取与阅读位置跟踪。
 * @param props 当前文档的编辑器实例和目录所在的布局。
 * @returns 至少有两个标题时显示手机顶栏入口或桌面目录轨道。
 */
export default function HeadingToc({
  editor,
  isMobile,
}: {
  editor: Editor;
  isMobile: boolean;
}): ReactElement | null {
  const navigation = useHeadingNavigation(editor);
  if (navigation.headings.length < 2) return null;
  return isMobile ? <MobileHeadingSheet {...navigation} /> : <DesktopHeadingRail {...navigation} />;
}
