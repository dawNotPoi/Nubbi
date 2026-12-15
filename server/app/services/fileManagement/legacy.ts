import { buildPaginationResult, type PaginationInput, type PaginationResult } from "@/common/pagination";
import { buildPageSlices } from "./listFilters";
import { httpError } from "@/common/http-error";
import { File } from "@/models/file/file";
import { Folder } from "@/models/file/folder";
import path from "node:path";
import { allocateItemName, isItemNameTaken } from "./itemName";
import { withFileFolderStructureLock } from "./structureLock";

/** 旧版接口的文件夹/文件文档类型 */
type LegacyFolderDocument = InstanceType<typeof Folder>;
type LegacyFileDocument = InstanceType<typeof File>;

export type LegacyFileListResult = PaginationResult<LegacyFolderDocument | LegacyFileDocument> & {
  folders: LegacyFolderDocument[];
  files: LegacyFileDocument[];
};

/** 校验父文件夹存在且归属正确 */
const assertOwnedParent = async (
  ownerId: string,
  parentId: string | null,
): Promise<void> => {
  if (!parentId) return;
  const exists = await Folder.exists({ _id: parentId, ownerId });
  if (!exists) throw httpError(404, "父文件夹不存在或无权访问");
};

/** @param ownerId 账号。@param parentId 目录。@param pagination 分页参数。@returns 文件夹优先的混合页，保留当页分类。 */
export const listFilesLegacy = async (
  ownerId: string,
  parentId: string | null,
  pagination: PaginationInput,
): Promise<LegacyFileListResult> => {
  await assertOwnedParent(ownerId, parentId);
  const folderFilter = { ownerId, parentId };
  const fileFilter = { ownerId, folderId: parentId, status: "active" };
  const [folderCount, fileCount] = await Promise.all([
    Folder.countDocuments(folderFilter), File.countDocuments(fileFilter),
  ]);
  const slices = buildPageSlices(folderCount, pagination.offset, pagination.limit);
  const [folders, files] = await Promise.all([
    slices.folderLimit > 0 ? Folder.find(folderFilter).sort({ name: 1, _id: 1 })
      .skip(slices.folderSkip).limit(slices.folderLimit) : [],
    slices.fileLimit > 0 ? File.find(fileFilter).select("-bucket -objectKey").sort({ createdAt: -1, _id: -1 })
      .skip(slices.fileSkip).limit(slices.fileLimit) : [],
  ]);
  return { ...buildPaginationResult<LegacyFolderDocument | LegacyFileDocument>([...folders, ...files], folderCount + fileCount, pagination), folders, files };
};

/**
 * 创建可立即改名的文件夹，避免连续创建时默认名重复。
 * @param ownerId 当前账号。
 * @param name 初始名称。
 * @param parentId 目标目录。
 * @returns 新建的文件夹。
 */
export const createFolderLegacy = async (
  ownerId: string,
  name: string,
  parentId: string | null,
): Promise<LegacyFolderDocument> =>
  withFileFolderStructureLock(ownerId, async () => {
    await assertOwnedParent(ownerId, parentId);
    const available = await allocateItemName(ownerId, parentId, name, "folder");
    return Folder.create({ name: available, parentId, ownerId });
  });

/** @param ownerId 账号。@param pagination 分页参数。@returns 文件夹目录分页。 */
export const getFoldersLegacy = async (
  ownerId: string,
  pagination: PaginationInput,
): Promise<PaginationResult<LegacyFolderDocument>> => {
  const [items, total] = await Promise.all([
    Folder.find({ ownerId }).select("_id name parentId createdAt updatedAt")
      .sort({ name: 1, _id: 1 }).skip(pagination.offset).limit(pagination.limit),
    Folder.countDocuments({ ownerId }),
  ]);
  return buildPaginationResult(items, total, pagination);
};

/**
 * 在目录锁内检查新名称，冲突时保留原件；原名提交不受历史重名数据影响。
 * @param ownerId 当前账号。
 * @param id 项目 ID。
 * @param name 手动输入的名称。
 * @param kind 项目类型。
 * @returns 修改后的项目，项目不存在时返回空值。
 */
export const renameItemLegacy = async (
  ownerId: string,
  id: string,
  name: string,
  kind: "file" | "folder",
): Promise<LegacyFolderDocument | LegacyFileDocument | null> =>
  withFileFolderStructureLock(ownerId, async () => {
    const filter = { _id: id, ownerId };
    const activeFile = { ...filter, status: "active" };
    const item = kind === "folder"
      ? await Folder.findOne(filter)
      : await File.findOne(activeFile).select("-bucket -objectKey");
    if (!item || item.name === name) return item;
    const parentId = "status" in item ? item.folderId : item.parentId;
    if (await isItemNameTaken(ownerId, parentId ?? null, name)) {
      throw httpError(409, "当前目录已有同名项目，请换一个名称");
    }
    if (kind === "folder") {
      return Folder.findOneAndUpdate(filter, { $set: { name } }, { new: true });
    }
    return File.findOneAndUpdate(
      activeFile,
      { $set: { name, extension: path.extname(name) } },
      { new: true, projection: { bucket: 0, objectKey: 0 } },
    );
  });
