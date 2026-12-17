import { createContext, useContext } from "react";

/** 工作区页头次级按钮可选外观，供调用方按需在 outline 与 ghost 间切换。 */
export type WorkspaceSecondaryVariant = "outline" | "ghost";

/** 在页头操作区向下传递次级按钮变体的共享上下文。 */
export const WorkspaceHeaderContext = createContext<WorkspaceSecondaryVariant>("outline");

/**
 * 读取当前工作区页头配置的次级按钮外观，便于业务封装按钮自动对齐页头风格。
 * @param override 组件显式指定的外观，传入时优先于上下文配置。
 * @returns 实际生效的按钮变体。
 */
export function useWorkspaceSecondaryVariant(
  override?: WorkspaceSecondaryVariant,
): WorkspaceSecondaryVariant {
  const inherited = useContext(WorkspaceHeaderContext);
  return override ?? inherited;
}
