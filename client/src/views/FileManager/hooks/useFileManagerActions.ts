import {
  createFolder as requestCreateFolder,
  fileDirectoryQueryKey,
  fileListQueryRoot,
  fileRecentQueryKey,
  fileStatsQueryKey,
  moveFileItemsBatch,
  renameFile,
} from "@/api/file";
import { toast } from "@/components/ui/toast";
import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import type { FileListItem, FileListData, FileTarget } from "@shared/contracts/file";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { DEFAULT_FOLDER_NAME, getErrorMessage } from "../model/file";
import { useFileDeletion, type FileDeletion } from "./useFileDeletion";

/** 文件写入动作在菜单、拖放与对话框间共享。 */
export interface FileManagerActions extends FileDeletion {
  creating: boolean;
  createFolder: () => Promise<void>;
  rename: (item: FileListItem, name: string) => Promise<boolean>;
  moveItems: (targets: FileListItem[], folderId: string | null) => Promise<boolean>;
}

type Removal = { type: "delete" } | { type: "move"; destination: string | null };

interface UseFileManagerActionsOptions {
  ownerId: string;
  parentId?: string;
  startEditing: (id: string) => void;
  resetForCreate: () => void;
  removeFromPage: (operation: "delete" | "move", removed: FileTarget[]) => void;
}

/**
 * 处理目录写入与缓存失效，选择与分页由当前目录维护。
 * @param options 账号与目录范围、新建和移出本页时的状态更新。
 * @returns 新建、改名、移动与永久删除动作。
 */
export function useFileManagerActions(options: UseFileManagerActionsOptions): FileManagerActions {
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);

  /** 只刷新发生变化的目录，保留其他目录的查询结果。 */
  const refreshDirectory = (parentId: string | null | undefined): Promise<void> =>
    queryClient.invalidateQueries({
      queryKey: fileDirectoryQueryKey(options.ownerId, parentId),
    });
  /** 每次写入只随来源目录刷新一次最近文件，跨目录移动时避免重复请求。 */
  const refreshSourceDirectory = async (): Promise<void> => {
    await Promise.all([
      refreshDirectory(options.parentId),
      queryClient.invalidateQueries({ queryKey: fileRecentQueryKey(options.ownerId) }),
    ]);
  };
  /** 同步服务端配额摘要。 */
  const refreshStats = (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: fileStatsQueryKey(options.ownerId) });
  /** 目录改名、移动或删除后，后代页的旧面包屑不再有效。 */
  const removeDescendantCaches = (folderIds: string[]): void => {
    const affected = new Set(folderIds);
    if (affected.size === 0) return;
    queryClient.removeQueries({
      queryKey: fileListQueryRoot(options.ownerId),
      predicate: (query) => {
        const directory = queryClient.getQueryData<FileListData>(query.queryKey);
        return Boolean(
          directory?.breadcrumbs?.some((crumb) => crumb._id && affected.has(crumb._id)),
        );
      },
    });
  };

  /**
   * 同步当前页后清除旧路径缓存，移动需刷新目标目录，删除需刷新容量。
   * @param removed 实际离开本页的顶层文件与文件夹。
   * @param operation 移出原因，移动时指定目标目录，根目录用 null。
   * @returns 相关查询刷新后结束。
   */
  const afterRemoval = async (removed: FileTarget[], operation: Removal): Promise<void> => {
    options.removeFromPage(operation.type, removed);
    removeDescendantCaches(removed.filter(({ kind }) => kind === "folder").map(({ id }) => id));
    await Promise.all([
      refreshSourceDirectory(),
      operation.type === "delete" ? refreshStats() : refreshDirectory(operation.destination),
    ]);
  };

  const deletion = useFileDeletion(options.ownerId, (removed) =>
    afterRemoval(removed, { type: "delete" }),
  );

  /** 在当前目录创建默认文件夹，刷新后进入行内命名。 */
  const createFolder = async (): Promise<void> => {
    if (creating) return;
    const authSession = requireSession();
    options.resetForCreate();
    setCreating(true);
    try {
      const folder = await requestCreateFolder(DEFAULT_FOLDER_NAME, options.parentId);
      if (!isCurrentSession(authSession)) return;
      if (!folder?._id) throw new Error("新建文件夹失败");
      await Promise.all([refreshSourceDirectory(), refreshStats()]);
      if (!isCurrentSession(authSession)) return;
      options.startEditing(folder._id);
    } catch (error) {
      if (!isCurrentSession(authSession)) return;
      toast.error(getErrorMessage(error, "新建文件夹失败"));
    } finally {
      if (isCurrentSession(authSession)) setCreating(false);
    }
  };

  /** 改名冲突时显示服务端原因并保留旧名称。 */
  const rename = async (item: FileListItem, name: string): Promise<boolean> => {
    const authSession = requireSession();
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 255 || /[\\/\0]/.test(trimmed)) {
      toast.warning("名称需为 1 到 255 个字符，不能包含目录分隔符");
      return false;
    }
    if (trimmed === item.name) return true;
    try {
      await renameFile(item._id, trimmed, item.kind);
      if (!isCurrentSession(authSession)) return false;
      toast.success("重命名成功");
      if (item.kind === "folder") removeDescendantCaches([item._id]);
      await refreshSourceDirectory();
      return true;
    } catch (error) {
      if (!isCurrentSession(authSession)) return false;
      toast.error(getErrorMessage(error, "重命名失败"));
      return false;
    }
  };

  /**
   * 批量移动指定条目到目标目录，供移动对话框与拖拽复用。
   * @param targets 待移动的文件或文件夹。
   * @param targetFolderId 目标目录 ID，null 表示根目录。
   * @returns 是否至少移动成功一批。
   */
  const moveItems = async (
    targets: FileListItem[],
    targetFolderId: string | null,
  ): Promise<boolean> => {
    if (targets.length === 0) return false;
    const authSession = requireSession();
    try {
      const payload = targets.map(({ _id, kind }) => ({ id: _id, kind }));
      const { moved, skipped, failed } = await moveFileItemsBatch(payload, targetFolderId);
      if (!isCurrentSession(authSession)) return false;
      if (failed.length || skipped.length) {
        const reason = failed[0]?.reason ?? skipped[0]?.reason;
        const prefix = moved.length
          ? "已移动 " + moved.length + " 项，" + (failed.length + skipped.length) + " 项保留原位。"
          : "";
        toast.warning(prefix + reason);
      } else toast.success("已移动 " + moved.length + " 项");
      if (!moved.length) return false;
      await afterRemoval(moved, { type: "move", destination: targetFolderId });
      return true;
    } catch (error) {
      if (!isCurrentSession(authSession)) return false;
      toast.error(getErrorMessage(error, "移动失败"));
      return false;
    }
  };

  return { ...deletion, createFolder, creating, moveItems, rename };
}
