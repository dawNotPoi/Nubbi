import { createContext, useContext } from "react";
import type { EditorMode } from "./model/interactionMode";
import type { EditorComponents, EditorServices } from "./types";

/** 节点视图、建议浮层和工具栏共用交互层与宿主能力，不在扩展里缓存模式。 */
export interface EditorModeValue extends EditorServices {
  mode: EditorMode;
  editable: boolean;
  components?: EditorComponents;
}

/** 每个正文实例提供自己的交互上下文，避免多编辑器互相覆盖。 */
export const EditorModeContext = createContext<EditorModeValue>({
  mode: "desktop",
  editable: true,
});

/**
 * 在普通子组件以及 Tiptap 的 React 门户中读取最新能力。
 * @returns 所属编辑器的模式、编辑权限和可选宿主回调。
 */
export function useEditorMode(): EditorModeValue {
  return useContext(EditorModeContext);
}
