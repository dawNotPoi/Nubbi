import type { FileListItem } from "@shared/contracts/file";
import type { KeyboardEventHandler } from "react";

/** 页面可按需注入的事件和提示，业务组件不依赖具体按键。 */
export interface ListBindings {
  onKeyDown?: KeyboardEventHandler<HTMLElement>;
  hints?: { rename: string; remove: string };
}

/** 菜单、批量操作和可选按键共用的动作。 */
export type FileAction = "open" | "download" | "share" | "rename" | "move" | "remove";

/** 目标始终由触发动作的行或当前选择显式提供。 */
export type RunFileAction = (action: FileAction, targets: FileListItem[]) => void;
