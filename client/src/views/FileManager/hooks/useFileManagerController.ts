import { requireSession } from "@/lib/auth/auth-navigation";
import type { FileListItem } from "@shared/contracts/file";
import { useGlobalUpload } from "@/hooks/upload/useGlobalUpload";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { buildFilePath, toRouteCrumbs } from "../model/routePath";
import type { RunFileAction } from "../types";
import { useFileAccessActions, type FileAccess } from "./useFileAccessActions";
import {
  useFileDirectory,
  type FileDirectory,
  type FileFilters,
  type FileNavigation,
  type FileStorage,
} from "./useFileDirectory";
import { useFileDrag, type FileDrag } from "./useFileDrag";
import { useFileManagerActions, type FileManagerActions } from "./useFileManagerActions";
import type { FileSelection } from "./useFileSelection";

/** 页面分发各自的状态与动作，查询库与写入所需的底层 setter 留在控制器内部。 */
export interface FileManagerController {
  directory: FileDirectory;
  filters: FileFilters;
  navigation: FileNavigation;
  storage: FileStorage;
  selection: FileSelection;
  actions: FileManagerActions;
  access: FileAccess;
  drag: FileDrag;
  editing: { id: string | null; finish: (id?: string) => void };
  move: {
    open: boolean;
    targets: FileListItem[];
    show: (targets: FileListItem[]) => void;
    close: () => void;
  };
  uploads: { open: boolean; setOpen: (open: boolean) => void; upload: (files: File[]) => void };
  run: RunFileAction;
  openItem: (item: FileListItem) => void;
  refresh: () => void;
}

/**
 * @returns 当前目录、文件操作、拖放和弹层状态，按职责分组供页面分发。
 */
export function useFileManagerController(): FileManagerController {
  const ownerId = requireSession().user.id;
  const navigate = useNavigate();
  const {
    directory,
    navigation,
    filters,
    storage,
    selection,
    editingId,
    setEditingId,
    directoryChanged,
    removeFromPage,
    resetForCreate,
  } = useFileDirectory(ownerId);
  const { items, parentId, currentFolderName } = directory;
  const { breadcrumbs } = navigation;
  const access = useFileAccessActions(items);
  const [moveTargets, setMoveTargets] = useState<FileListItem[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const { createUploadTasks } = useGlobalUpload();
  // 切换目录时丢弃原路径下的预览和移动目标，上传任务继续由全局队列处理。
  if (directoryChanged) {
    setMoveTargets([]);
    access.closePreview();
  }
  const actions = useFileManagerActions({
    ownerId,
    parentId,
    resetForCreate,
    removeFromPage,
    startEditing: setEditingId,
  });

  /** 打开文件走预览资格校验，打开目录进入对应地址。 */
  const openItem = (item: FileListItem): void => {
    if (item.kind === "file") return access.preview(item);
    navigate(buildFilePath([...toRouteCrumbs(breadcrumbs), { id: item._id, name: item.name }]));
  };
  /** 菜单、显式按钮、批量栏和按键共用一组真实动作。 */
  const run: RunFileAction = (action, targets) => {
    const first = targets[0];
    if (!first) return;
    switch (action) {
      case "open":
        openItem(first);
        break;
      case "rename":
        setEditingId(first._id);
        break;
      case "download":
        void access.download(first);
        break;
      case "share":
        void access.share(first);
        break;
      case "move":
        setMoveTargets(targets);
        break;
      case "remove":
        if (targets.length === 1) actions.deleteOne(first);
        else actions.deleteSelected(targets);
        break;
    }
  };

  /**
   * 把文件上传到指定目录并打开上传面板。
   * @param files 待上传文件列表。
   * @param folderId 目标目录 ID，null 表示根目录。
   * @param folderName 目标目录名称，用于上传面板展示。
   * @returns 无返回值。
   */
  const uploadTo = (files: File[], folderId: string | null, folderName?: string): void => {
    if (files.length === 0) return;
    void createUploadTasks(files, folderId ?? undefined, folderName);
    setUploadOpen(true);
  };

  const drag = useFileDrag({ parentId, moveItems: actions.moveItems, uploadTo });

  /** 保存结束时仅退出原有行的编辑，避免关闭异步期间新打开的下一行。 */
  function finishEditing(id?: string): void {
    setEditingId((current) => (id === undefined || current === id ? null : current));
  }

  /** 手动刷新同时更新配额并撤销本页选择。 */
  function refresh(): void {
    selection.clearSelection();
    directory.refetch();
    storage.refetch();
  }

  return {
    directory,
    filters,
    navigation,
    storage,
    selection,
    actions,
    access,
    drag,
    openItem,
    run,
    refresh,
    editing: { id: editingId, finish: finishEditing },
    move: {
      open: moveTargets.length > 0,
      targets: moveTargets,
      show: setMoveTargets,
      close: () => setMoveTargets([]),
    },
    uploads: {
      open: uploadOpen,
      setOpen: setUploadOpen,
      upload: (files) => uploadTo(files, parentId ?? null, currentFolderName),
    },
  };
}
