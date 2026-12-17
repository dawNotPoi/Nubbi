import type { ApiKeyPurpose, ApiKeySummary } from "@shared/contracts/apiKey";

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
export const getTokenPurpose = (token: ApiKeySummary): ApiKeyPurpose => {
  return token.metadata?.kind === "mcp" ? "mcp" : "general";
};

/**
 * 将令牌的权限范围转换为界面可读的名称。
 * @param token 待展示的令牌。
 * @returns 可以直接展示的权限标签。
 */
export const getTokenPermissionLabels = (token: ApiKeySummary): string[] => {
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
