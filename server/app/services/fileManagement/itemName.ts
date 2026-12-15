import { File } from "@/models/file/file";
import { Folder } from "@/models/file/folder";
import type { Types } from "mongoose";
import path from "node:path";

/** 根目录统一使用 null，兼容请求中的字符串和任务记录中的对象 ID。 */
type DirectoryId = string | Types.ObjectId | null;
const NAME_LIMIT = 255;
const CANDIDATE_COUNT = 32;

/** 按接口的 UTF-16 长度限制裁剪，不拆开代理对。 */
const truncateName = (value: string, limit: number): string =>
  value.slice(0, limit).replace(/[\uD800-\uDBFF]$/, "");

/** 编号只插在文件最后一段扩展名前。文件夹名和点文件按完整名称处理。 */
const numberedName = (name: string, extension: string, index: number): string => {
  const number = " (" + index + ")";
  const stem = name.slice(0, name.length - extension.length);
  const firstLength = (stem.codePointAt(0) ?? 0) > 0xffff ? 2 : 1;
  const suffix = truncateName(extension, NAME_LIMIT - number.length - firstLength);
  return truncateName(stem, NAME_LIMIT - number.length - suffix.length) + number + suffix;
};

/**
 * 文件夹和活跃文件共享同一目录名称空间，忽略已删除记录。
 * @param ownerId 当前账号。
 * @param parentId 目标目录。
 * @param name 要检查的完整名称。
 * @returns 是否已经占用该名称。
 */
export const isItemNameTaken = async (
  ownerId: string,
  parentId: DirectoryId,
  name: string,
): Promise<boolean> => {
  const [file, folder] = await Promise.all([
    File.exists({ ownerId, folderId: parentId, status: "active", name }),
    Folder.exists({ ownerId, parentId, name }),
  ]);
  return Boolean(file || folder);
};

/**
 * 调用方持有账号目录锁直到写入。遇到连续重名时分批匹配候选，优先复用空缺的最小编号。
 * @param ownerId 当前账号。
 * @param parentId 目标目录。
 * @param name 上传原名或文件夹默认名称。
 * @param kind 新建项目类型。
 * @returns 可直接用于落库的名称。
 */
export const allocateItemName = async (
  ownerId: string,
  parentId: DirectoryId,
  name: string,
  kind: "file" | "folder",
): Promise<string> => {
  if (!(await isItemNameTaken(ownerId, parentId, name))) return name;
  const extension = kind === "file" && !name.endsWith(".") ? path.extname(name) : "";
  for (let first = 1; ; first += CANDIDATE_COUNT) {
    const candidates = Array.from({ length: CANDIDATE_COUNT }, (_, i) =>
      numberedName(name, extension, first + i),
    );
    const filter = { ownerId, name: { $in: candidates } };
    const [files, folders] = await Promise.all([
      File.distinct("name", { ...filter, folderId: parentId, status: "active" }),
      Folder.distinct("name", { ...filter, parentId }),
    ]);
    const taken = new Set([...files, ...folders]);
    const available = candidates.find((candidate) => !taken.has(candidate));
    if (available) return available;
  }
};
