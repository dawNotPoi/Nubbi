import { httpError } from "@/common/http-error";
import { File } from "@/models/file/file";
import { headObject, type ObjectLocation } from "@/services/fileObjectStorage";

/** 签名时使用当前文件记录中的名称和媒体类型，以支持重命名与秒传别名。 */
export type OwnedFileResource = ObjectLocation & {
  name: string;
  extension?: string | null;
  mimeType?: string | null;
};

/**
 * 每次换取短期地址都重新校验数据库引用和物理对象。
 * @param fileId 文件记录标识。
 * @param userId 通过登录或应用签名校验的账号。
 * @returns 可签发读取权限的文件记录。
 */
export const requireOwnedFileResource = async (
  fileId: string,
  userId: string,
): Promise<OwnedFileResource> => {
  const file = await File.findOne({ _id: fileId, ownerId: userId, status: "active" })
    .select("name extension mimeType bucket objectKey")
    .lean();
  if (!file) throw httpError(404, "文件不存在或无权访问");
  if (!file.bucket || !file.objectKey || !(await headObject(file))) {
    throw httpError(404, "文件资源不存在");
  }
  return file;
};
