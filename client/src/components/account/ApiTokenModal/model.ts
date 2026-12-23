import type { ApiKeyPurpose, ApiKeySummary } from "@shared/contracts/apiKey";
import { BookOpen, Bot, Globe2 } from "lucide-react";
import type { Note } from "@/api/note";
import { buildTargetChildrenByParentId, normalizeNoteTitle } from "@/lib/note/hierarchy";
import { getNotePathLabel } from "@/lib/note/library";

/** 两端的创建选项、目录和权限说明共用同一组用途，避免把只读密钥标成通用。 */
export const TOKEN_PURPOSES = {
  mcp: {
    value: "mcp",
    label: "MCP Agent",
    Icon: Bot,
    description: "读取笔记，并管理 Agent 创建的笔记。",
    placeholder: "例如：本地 Claude",
  },
  "published-notes": {
    value: "published-notes",
    label: "公开笔记只读",
    Icon: BookOpen,
    description: "应用只能读取你在目录及其子目录中主动公开的笔记。",
    placeholder: "例如：作品展示站",
  },
  general: {
    value: "general",
    label: "通用 API",
    Icon: Globe2,
    description: "用于外部程序集成，拥有完整账号权限。",
    placeholder: "例如：数据同步工具",
  },
} as const;

/** 筛选项只保留共享 Select 需要的值和名称。 */
export const PURPOSE_FILTERS = [
  { value: "all", label: "全部用途" },
  ...Object.values(TOKEN_PURPOSES).map(({ value, label }) => ({ value, label })),
];

const MCP_PERMISSION_LABELS: Record<string, string> = {
  read: "读取",
  create: "创建",
  update: "编辑",
  move: "移动",
  archive: "归档",
  trash: "移入回收站",
  restore: "恢复",
};

const DEFAULT_MCP_PERMISSIONS = Object.values(MCP_PERMISSION_LABELS);

/**
 * 按令牌元数据确定页面上显示的用途。
 * @param token 当前令牌的公开信息。
 * @returns 用于匹配说明与权限的用途。
 */
export const getTokenPurpose = (token: ApiKeySummary): ApiKeyPurpose => token.metadata.kind;

/**
 * 仅将笔记权限转换为标签，目录只读密钥的范围由用途说明展示。
 * @param token 待展示的令牌。
 * @returns 可以直接展示的权限标签。
 */
export const getTokenPermissionLabels = (token: ApiKeySummary): string[] => {
  if (getTokenPurpose(token) === "published-notes") return [];
  const notePermissions = token.permissions?.note;

  if (Array.isArray(notePermissions)) {
    return notePermissions.flatMap((permission) =>
      typeof permission === "string" && MCP_PERMISSION_LABELS[permission]
        ? [MCP_PERMISSION_LABELS[permission]]
        : [],
    );
  }

  return getTokenPurpose(token) === "mcp" ? DEFAULT_MCP_PERMISSIONS : [];
};

/** 选择器只需要目标标识和可辨认上级的标题路径。 */
export type TokenRootOption = { id: string; title: string; path: string };

/**
 * 只沿合法顶层向下走，带密码、已删除、断链和循环节点的整个分支都不可授权。
 * @param notes 当前账号的笔记摘要，分页期间重复出现的节点以最后一次为准。
 * @returns 保持笔记库最近编辑顺序的可选目录。
 */
export function getTokenRootOptions(notes: Note[]): TokenRootOption[] {
  const byId = new Map(notes.map((note) => [note._id, note]));
  const eligible = Array.from(byId.values()).filter((note) => !note.deletedAt && !note.password);
  const children = buildTargetChildrenByParentId(eligible, new Set());
  const reachable = new Set(
    eligible.filter((note) => note.parentId == null).map((note) => note._id),
  );
  for (const id of reachable) {
    for (const child of children.get(id) ?? []) reachable.add(child._id);
  }
  return eligible
    .filter((note) => reachable.has(note._id))
    .map((note) => ({
      id: note._id,
      title: normalizeNoteTitle(note.title),
      path: getNotePathLabel(note._id, byId) || "笔记库根目录",
    }));
}
