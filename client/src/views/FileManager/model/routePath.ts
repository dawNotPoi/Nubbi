import type { FileBreadcrumb } from "@shared/contracts/file";

/** 从地址栏读写的目录片段，保留目录标识和显示名。 */
export type CrumbItem = { id: string; name: string };

/** 兼容历史记录中没有名称的文件夹。 */
const normalizeName = (name: string): string => name.trim() || "未命名文件夹";

/**
 * @param crumb 目录 ID 与显示名。
 * @returns 可直接放进路径的目录片段。
 */
const buildCrumbSegment = ({ id, name }: CrumbItem): string =>
  `${id}-${encodeURIComponent(normalizeName(name))}`;

/**
 * @param segment 单级目录片段。
 * @returns 兼容旧地址和名称解码失败的路径项。
 */
const parseCrumbSegment = (segment: string): CrumbItem => {
  const separatorIndex = segment.indexOf("-");
  const id = separatorIndex < 0 ? segment : segment.slice(0, separatorIndex);
  const encodedName = separatorIndex < 0 ? "" : segment.slice(separatorIndex + 1);
  try {
    return { id, name: decodeURIComponent(encodedName) || id };
  } catch {
    return { id, name: encodedName || id };
  }
};

/**
 * @param splat 通配路由内容。
 * @returns 去掉空片段后的路径。
 */
export const parseSplatToCrumbs = (splat: string): CrumbItem[] =>
  splat.split("/").filter(Boolean).map(parseCrumbSegment);

/**
 * @param splat 文件目录的通配路由路径。
 * @returns 最末级文件夹 ID，根目录返回 undefined。
 */
export const getFolderIdFromSplat = (splat: string): string | undefined => {
  const crumbs = parseSplatToCrumbs(splat);
  return crumbs[crumbs.length - 1]?.id;
};

/**
 * @param crumbs 不含根节点的目录链。
 * @returns 可访问的文件页地址。
 */
export const buildFilePath = (crumbs: CrumbItem[]): string => {
  const path = crumbs.map(buildCrumbSegment).join("/");
  return path ? `/file/${path}` : "/file";
};

/**
 * @param breadcrumbs 服务端返回的完整路径。
 * @returns 去掉根目录后的路由项。
 */
export const toRouteCrumbs = (breadcrumbs: FileBreadcrumb[]): CrumbItem[] =>
  breadcrumbs.flatMap((item) => (item._id ? [{ id: item._id, name: item.name }] : []));
