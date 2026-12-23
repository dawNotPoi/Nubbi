import {
  Download,
  Eye,
  FolderInput,
  FolderOpen,
  Link,
  Pencil,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import type { FileListItem } from "@shared/contracts/file";
import type { FileAction, ListBindings } from "../../../types";

interface MenuAction {
  label: string;
  action: FileAction;
  icon: LucideIcon;
  hint?: string;
  divider?: boolean;
}

/**
 * 右键和更多菜单采用同一组选中目标。批量只允许移动或删除。
 * @param targets 当前操作实际影响的项目。
 * @param hints 可选的键盘操作提示。
 * @returns 按对象类型筛选后的动作清单。
 */
export function fileRowMenu(targets: FileListItem[], hints?: ListBindings["hints"]): MenuAction[] {
  const actions: MenuAction[] = [];
  if (targets.length === 1) {
    if (targets[0].kind === "folder")
      actions.push({ label: "打开", action: "open", icon: FolderOpen });
    else
      actions.push(
        { label: "预览", action: "open", icon: Eye },
        { label: "下载", action: "download", icon: Download },
        { label: "复制分享链接", action: "share", icon: Link },
      );
    actions.push({
      label: "重命名",
      action: "rename",
      icon: Pencil,
      divider: true,
      hint: hints?.rename,
    });
  }
  actions.push(
    { label: "移动到", action: "move", icon: FolderInput },
    { label: "删除", action: "remove", icon: Trash2, divider: true, hint: hints?.remove },
  );
  return actions;
}
