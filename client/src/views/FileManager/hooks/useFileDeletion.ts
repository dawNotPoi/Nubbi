import { deleteFile, deleteTargetsBatch } from "@/api/file";
import { toast } from "@/components/ui/toast";
import { useConfirmation } from "@/hooks/useConfirmation";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import type { FileListItem, FileTarget } from "@shared/contracts/file";
import { getErrorMessage } from "../model/file";

/** 单项和批量的范围说明、确认文案与返回结构不同。 */
export interface FileDeletion {
  deleteOne: (item: FileListItem) => void;
  deleteSelected: (items: FileListItem[]) => void;
}

/**
 * 打开确认框时固定删除对象，提交前和异步返回后都核对当前会话。
 * @param ownerId 操作发起账号。
 * @param afterDelete 在服务端确认后同步实际移除的顶层条目。
 * @returns 单项与批量永久删除入口。
 */
export function useFileDeletion(
  ownerId: string,
  afterDelete: (removed: FileTarget[]) => Promise<void>,
): FileDeletion {
  const confirm = useConfirmation(ownerId);

  /**
   * 单项删除按种类说明删除范围，文件夹需要明确包含其全部内容。
   * @param item 确认时显示的目标。
   * @returns 无返回值。
   */
  const deleteOne = (item: FileListItem): void => {
    const authSession = requireSession();
    confirm({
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
          await deleteFile(item._id, item.kind);
          if (!isCurrentSession(authSession)) return;
          toast.success("删除成功");
          await afterDelete([{ id: item._id, kind: item.kind }]);
        } catch (error) {
          if (!isCurrentSession(authSession)) return;
          toast.error(getErrorMessage(error, "删除失败"));
          throw error;
        }
      },
    });
  };

  /**
   * 按发起操作时的选择固定目标，忽略确认期间其他选择变化。
   * @param items 待确认的文件及文件夹列表。
   * @returns 无返回值。
   */
  const deleteSelected = (items: FileListItem[]): void => {
    if (items.length === 0) return;
    const authSession = requireSession();
    const targets = items.map(({ _id, kind }) => ({ id: _id, kind }));
    confirm({
      title: `删除选中的 ${targets.length} 项`,
      content: "所选项目及文件夹内的全部内容将被永久删除，且无法恢复。",
      okText: "删除",
      danger: true,
      cancelText: "取消",
      onOk: async () => {
        if (!isCurrentSession(authSession)) return;
        try {
          const result = await deleteTargetsBatch(targets);
          if (!isCurrentSession(authSession)) return;
          const missing = result.missingFileIds.length + result.missingFolderIds.length;
          if (missing > 0) toast.warning(`已删除 ${result.deletedCount} 项，${missing} 项未处理`);
          else toast.success(`已删除 ${result.deletedCount} 项`);
          const deletedIds = new Set(result.deletedIds);
          const removedTargets = targets.filter(({ id }) => deletedIds.has(id));
          await afterDelete(removedTargets);
        } catch (error) {
          if (!isCurrentSession(authSession)) return;
          toast.error(getErrorMessage(error, "批量删除失败"));
          throw error;
        }
      },
    });
  };

  return { deleteOne, deleteSelected };
}
