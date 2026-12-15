import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import {
  createFolder as requestCreateFolder,
  deleteFile,
  deleteTargetsBatch,
  fileDirectoryQueryKey,
  fileListQueryRoot,
  fileStatsQueryKey,
  moveFileItemsBatch,
  renameFile,
  type FileListItem,
} from "@/api/file";
import { DEFAULT_FOLDER_NAME, FILE_PAGE_SIZE, getErrorMessage } from "../model/file";
import { useQueryClient } from "@tanstack/react-query";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

interface UseFileManagerActionsOptions {
  items: FileListItem[];
  moveTargets: FileListItem[];
  offset: number;
  ownerId: string;
  parentId?: string;
  selectedItems: FileListItem[];
  setEditingId: Dispatch<SetStateAction<string | null>>;
  setMoveOpen: Dispatch<SetStateAction<boolean>>;
  setMoveTargets: Dispatch<SetStateAction<FileListItem[]>>;
  setOffset: Dispatch<SetStateAction<number>>;
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
  resetForCreate: () => void;
}

/**
 * @param options 目录作用域、当前页和选择操作。
 * @returns 新建、改名、移动与永久删除动作。
 */
export function useFileManagerActions(options: UseFileManagerActionsOptions) {
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const deleteConfirmDestroyRef = useRef<
    ReturnType<typeof confirmDialog>["destroy"] | null
  >(null);

  /**
   * 销毁当前文件删除确认框，避免旧账号操作跨越身份切换继续存在。
   * @returns 无返回值。
   */
  const destroyDeleteConfirm = useCallback((): void => {
    const destroy = deleteConfirmDestroyRef.current;
    if (!destroy) return;
    deleteConfirmDestroyRef.current = null;
    destroy();
  }, []);

  useEffect(() => () => destroyDeleteConfirm(), [destroyDeleteConfirm, options.ownerId]);
  /** 只刷新发生变化的目录，保留其他目录的查询结果。 */
  const refreshDirectory = (parentId: string | null | undefined) =>
    queryClient.invalidateQueries({
      queryKey: fileDirectoryQueryKey(options.ownerId, parentId),
    });
  /** 刷新操作发起时所在目录。 */
  const refreshSourceDirectory = () => refreshDirectory(options.parentId);
  /** 同步服务端配额摘要。 */
  const refreshStats = () =>
    queryClient.invalidateQueries({ queryKey: fileStatsQueryKey(options.ownerId) });
  /** 目录改名、移动或删除后，后代页的旧面包屑不再有效。 */
  const removeDescendantCaches = (folderIds: string[]) => {
    const affected = new Set(folderIds);
    if (affected.size === 0) return;
    queryClient.removeQueries({
      predicate: (query) => {
        const root = fileListQueryRoot(options.ownerId);
        if (!root.every((part, index) => query.queryKey[index] === part)) return false;
        const response = query.state.data as {
          data?: { breadcrumbs?: Array<{ _id: string | null }> };
        } | undefined;
        return Boolean(response?.data?.breadcrumbs?.some(
          (crumb) => crumb._id && affected.has(crumb._id),
        ));
      },
    });
  };

  /** 在当前目录创建默认文件夹，刷新后进入行内命名。 */
  const createFolder = async () => {
    if (creating) return;
    const authSession = requireSession();
    options.resetForCreate();
    setCreating(true);
    try {
      const response = await requestCreateFolder(DEFAULT_FOLDER_NAME, options.parentId);
      if (!isCurrentSession(authSession)) return;
      if (response.code !== 1 || !response.data?._id) {
        toast.error(response.message || "新建文件夹失败");
        return;
      }
      await Promise.all([refreshSourceDirectory(), refreshStats()]);
      if (!isCurrentSession(authSession)) return;
      options.setEditingId(String(response.data._id));
    } catch (error) {
      if (!isCurrentSession(authSession)) return;
      toast.error(getErrorMessage(error, "新建文件夹失败"));
    } finally {
      if (isCurrentSession(authSession)) setCreating(false);
    }
  };

  /** 改名冲突时显示服务端原因并保留旧名称。 */
  const rename = async (item: FileListItem, name: string) => {
    const authSession = requireSession();
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 255 || /[\\/\0]/.test(trimmed)) {
      toast.warning("名称需为 1 到 255 个字符，不能包含目录分隔符");
      return false;
    }
    if (trimmed === item.name) return true;
    try {
      const response = await renameFile(item._id, trimmed, item.kind);
      if (!isCurrentSession(authSession)) return false;
      if (response.code !== 1) {
        toast.error(response.message || "重命名失败");
        return false;
      }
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

  /** 清理已移除的目录缓存，删空非首页时退一页。 */
  const afterDelete = async (
    removedTopLevelCount: number,
    removedFolderIds: string[] = [],
  ) => {
    options.setSelectedIds([]);
    options.setEditingId(null);
    removeDescendantCaches(removedFolderIds);
    if (removedTopLevelCount >= options.items.length && options.offset > 0) {
      options.setOffset(Math.max(0, options.offset - FILE_PAGE_SIZE));
    }
    await Promise.all([refreshSourceDirectory(), refreshStats()]);
  };

  /** 单项永久删除始终先确认，文件夹需要说明删除范围。 */
  const deleteOne = (item: FileListItem) => {
    const authSession = requireSession();
    destroyDeleteConfirm();
    const confirm = confirmDialog({
      title: item.kind === "folder" ? "删除文件夹" : "删除文件",
      content:
        item.kind === "folder"
          ? "文件夹「" + item.name + "」及其全部内容将被永久删除，且无法恢复。"
          : "文件「" + item.name + "」将被永久删除，且无法恢复。",
      okText: "删除",
      danger: true,
      cancelText: "取消",
      onOk: async () => {
        if (!isCurrentSession(authSession)) return;
        try {
          const response = await deleteFile(item._id, item.kind);
          if (!isCurrentSession(authSession)) return;
          if (response.code !== 1) throw new Error(response.message || "删除失败");
          toast.success("删除成功");
          await afterDelete(1, item.kind === "folder" ? [item._id] : []);
        } catch (error) {
          if (!isCurrentSession(authSession)) return;
          toast.error(getErrorMessage(error, "删除失败"));
          throw error;
        }
      },
    });
    deleteConfirmDestroyRef.current = confirm.destroy;
  };

  /** 确认时使用用户发起删除时的选择快照。 */
  const deleteSelected = () => {
    if (options.selectedItems.length === 0) return;
    const authSession = requireSession();
    const targets = options.selectedItems.map(({ _id, kind }) => ({ id: _id, kind }));
    destroyDeleteConfirm();
    const confirm = confirmDialog({
      title: `删除选中的 ${targets.length} 项`,
      content: "所选项目及文件夹内的全部内容将被永久删除，且无法恢复。",
      okText: "删除",
      danger: true,
      cancelText: "取消",
      onOk: async () => {
        if (!isCurrentSession(authSession)) return;
        try {
          const response = await deleteTargetsBatch(targets);
          if (!isCurrentSession(authSession)) return;
          if (response.code !== 1) throw new Error(response.message || "批量删除失败");
          const missing = response.data.missingFileIds.length + response.data.missingFolderIds.length;
          if (missing > 0) toast.warning(`已删除 ${response.data.deletedCount} 项，${missing} 项未处理`);
          else toast.success(`已删除 ${response.data.deletedCount} 项`);
          const deletedIds = new Set(response.data.deletedIds);
          const removedTargets = targets.filter(({ id }) => deletedIds.has(id));
          await afterDelete(
            removedTargets.length,
            removedTargets.filter(({ kind }) => kind === "folder").map(({ id }) => id),
          );
        } catch (error) {
          if (!isCurrentSession(authSession)) return;
          toast.error(getErrorMessage(error, "批量删除失败"));
          throw error;
        }
      },
    });
    deleteConfirmDestroyRef.current = confirm.destroy;
  };

  /** 将操作对象固定在本次移动弹窗中。 */
  const openMove = (targets: FileListItem[]) => {
    if (targets.length === 0) return;
    options.setMoveTargets(targets);
    options.setMoveOpen(true);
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
  ) => {
    if (targets.length === 0) return false;
    const authSession = requireSession();
    try {
      const payload = targets.map(({ _id, kind }) => ({ id: _id, kind }));
      const response = await moveFileItemsBatch(payload, targetFolderId);
      if (!isCurrentSession(authSession)) return false;
      if (response.code !== 1) throw new Error(response.message || "移动失败");
      const { moved, skipped, failed } = response.data;
      if (failed.length || skipped.length) {
        const reason = failed[0]?.reason ?? skipped[0]?.reason;
        const prefix = moved.length ? "已移动 " + moved.length + " 项，" + (failed.length + skipped.length) + " 项保留原位。" : "";
        toast.warning(prefix + reason);
      } else toast.success("已移动 " + moved.length + " 项");
      if (!moved.length) return false;
      const movedIds = new Set(moved.map((item) => item.id));
      options.setSelectedIds((ids) => ids.filter((id) => !movedIds.has(id)));
      if (moved.length >= options.items.length && options.offset > 0) {
        options.setOffset(Math.max(0, options.offset - FILE_PAGE_SIZE));
      }
      removeDescendantCaches(
        moved.filter(({ kind }) => kind === "folder").map(({ id }) => id),
      );
      await Promise.all([
        refreshSourceDirectory(),
        refreshDirectory(targetFolderId),
      ]);
      return true;
    } catch (error) {
      if (!isCurrentSession(authSession)) return false;
      toast.error(getErrorMessage(error, "移动失败"));
      return false;
    }
  };

  /** 移动弹窗和拖放使用相同的冲突处理。 */
  const moveTo = (targetFolderId: string | null) =>
    moveItems(options.moveTargets, targetFolderId);

  return {
    createFolder,
    creating,
    deleteOne,
    deleteSelected,
    moveItems,
    moveTo,
    openMove,
    rename,
  };
}
