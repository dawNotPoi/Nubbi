/** 创建目录和旧目录树接口返回的记录，没有列表行的 kind 字段。 */
export interface FolderRecord {
  _id: string;
  name: string;
  parentId?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/** 上传和秒传接口的文件记录，旧数据可能缺少媒体信息。 */
export interface FileRecord {
  _id: string;
  name: string;
  extension?: string;
  mimeType?: string;
  size?: number | string;
  folderId?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}
