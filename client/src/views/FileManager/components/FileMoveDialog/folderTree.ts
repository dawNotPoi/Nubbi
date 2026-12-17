import type { FileListItem } from "@shared/contracts/file";
import type { FolderRecord } from "@/api/fileRecords";

/** 目录树在渲染前完成可用性判断，根目录与子目录使用相同的选择规则。 */
export interface FolderTreeNode {
  id: string | null;
  name: string;
  reason: string;
  children: FolderTreeNode[];
}

/**
 * 源文件夹和后代禁用，冲突目录本身不可选，其无冲突的下级仍可选。
 * @param folders 已校验账号归属的完整目录列表。
 * @param targets 本次移动的选中项目。
 * @param currentId 源目录 ID。
 * @param conflicts 存在同名项的目录。
 * @returns 含根目录的层级树。
 */
export function buildFolderTree(
  folders: FolderRecord[],
  targets: FileListItem[],
  currentId: string | null,
  conflicts: (string | null)[],
): FolderTreeNode {
  const occupied = new Set(conflicts);
  const excluded = new Set(
    targets.filter((item) => item.kind === "folder").map((item) => item._id),
  );
  const children = new Map<string | null, FolderRecord[]>();
  for (const folder of folders) {
    const parent = folder.parentId ?? null;
    const entries = children.get(parent) ?? [];
    entries.push(folder);
    children.set(parent, entries);
  }

  /** 仅从根目录下降，归属异常或循环的目录不作为目标显示。 */
  const branch = (id: string | null, name: string, ancestorDisabled: boolean): FolderTreeNode => {
    const disabled = ancestorDisabled || (id !== null && excluded.has(id));
    const reason =
      id === currentId ? "当前位置" : disabled ? "不能移入" : occupied.has(id) ? "已有同名项" : "";
    return {
      id,
      name,
      reason,
      children: (children.get(id) ?? []).map((folder) => branch(folder._id, folder.name, disabled)),
    };
  };
  return branch(null, "全部文件", false);
}
