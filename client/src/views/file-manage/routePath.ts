import type { FileBreadcrumb } from "@/api/file";

export type CrumbItem = { id: string; name: string };

const normalizeName = (name: string) => name.trim() || "未命名文件夹";

export const buildCrumbSegment = ({ id, name }: CrumbItem) =>
  `${id}-${encodeURIComponent(normalizeName(name))}`;

export const parseCrumbSegment = (segment: string): CrumbItem => {
  const separatorIndex = segment.indexOf("-");
  const id = separatorIndex < 0 ? segment : segment.slice(0, separatorIndex);
  const encodedName = separatorIndex < 0 ? "" : segment.slice(separatorIndex + 1);
  try {
    return { id, name: decodeURIComponent(encodedName) || id };
  } catch {
    return { id, name: encodedName || id };
  }
};

export const parseSplatToCrumbs = (splat: string) =>
  splat.split("/").filter(Boolean).map(parseCrumbSegment);

/**
 * @param splat 文件目录的通配路由路径。
 * @returns 最末级文件夹 ID，根目录返回 undefined。
 */
export const getFolderIdFromSplat = (splat: string) => {
  const crumbs = parseSplatToCrumbs(splat);
  return crumbs[crumbs.length - 1]?.id;
};

export const buildFilePath = (crumbs: CrumbItem[]) => {
  const path = crumbs.map(buildCrumbSegment).join("/");
  return path ? `/file/${path}` : "/file";
};

export const toRouteCrumbs = (breadcrumbs: FileBreadcrumb[]) =>
  breadcrumbs.flatMap((item) =>
    item._id ? [{ id: item._id, name: item.name }] : [],
  );
