import { requireSession } from "@/lib/auth/auth-navigation";
import {
  fetchFileStats,
  fileDirectoryQueryKey,
  fileStatsQueryKey,
  listFiles,
  type FileBreadcrumb,
  type FileCategory,
  type FileEntryItem,
  type FileListItem,
} from "@/api/file";
import { useGlobalUpload } from "@/hooks/upload/useGlobalUpload";
import {
  FILE_PAGE_SIZE,
  resolveSort,
  type FileSortMode,
} from "../model/file";
import {
  readFilePreferences,
  writeFilePreferences,
} from "../model/preferences";
import { activeUploadCountAtom } from "@/store/atom/FileAtom";
import { isArchivePreviewBlocked } from "../model/filePreviewUtils";
import {
  buildFilePath,
  getFolderIdFromSplat,
  parseSplatToCrumbs,
  toRouteCrumbs,
} from "../model/routePath";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useFileAccessActions } from "./useFileAccessActions";
import { useFileManagerActions } from "./useFileManagerActions";
import type { RunFileAction } from "../types";
import { useFileDrag } from "./useFileDrag";
import { useFileSelection } from "./useFileSelection";

const EMPTY_ITEMS: FileListItem[] = [];

/** 桌面与移动共享业务控制器，事件绑定由各自视图提供。 */
export type FileManagerController = ReturnType<typeof useFileManagerController>;

/** @returns 当前目录数据、选择、导航、预览和文件操作。 */
export function useFileManagerController() {
  const ownerId = requireSession().user.id;
  const params = useParams();
  const splat = params["*"] ?? "";
  const parentId = getFolderIdFromSplat(splat);
  const navigate = useNavigate();
  const location = useLocation();
  const [preferences] = useState(readFilePreferences);
  const [search, setSearchState] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [category, setCategoryState] = useState<FileCategory>(
    preferences?.category ?? "all",
  );
  const [sortMode, setSortModeState] = useState<FileSortMode>(
    preferences?.sortMode ?? "updated-desc",
  );
  const [offset, setOffset] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveTargets, setMoveTargets] = useState<FileListItem[]>([]);
  const [previewItem, setPreviewItem] = useState<FileEntryItem | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const activeUploads = useAtomValue(activeUploadCountAtom);
  const { createUploadTasks } = useGlobalUpload();
  const sort = resolveSort(sortMode);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const [previousParentId, setPreviousParentId] = useState(parentId);
  if (previousParentId !== parentId) {
    setPreviousParentId(parentId);
    setOffset(0);
    setEditingId(null);
    setMoveOpen(false);
    setPreviewItem(null);
    setSearchState("");
    setDebouncedQuery("");
  }

  const query = useQuery({
    queryKey: [
      ...fileDirectoryQueryKey(ownerId, parentId),
      { limit: FILE_PAGE_SIZE, offset, query: debouncedQuery, category, ...sort },
    ],
    queryFn: () =>
      listFiles({
        parentId,
        limit: FILE_PAGE_SIZE,
        offset,
        query: debouncedQuery || undefined,
        category,
        ...sort,
      }),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const statsQuery = useQuery({
    queryKey: fileStatsQueryKey(ownerId),
    queryFn: fetchFileStats,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const data = query.data?.data;
  const items = data?.items ?? EMPTY_ITEMS;
  const fallbackBreadcrumbs: FileBreadcrumb[] = [
    { _id: null, name: "全部文件" },
    ...parseSplatToCrumbs(splat).map((item) => ({ _id: item.id, name: item.name })),
  ];
  const breadcrumbs = data?.breadcrumbs?.length
    ? data.breadcrumbs
    : fallbackBreadcrumbs;
  const currentFolderName = breadcrumbs[breadcrumbs.length - 1]?.name ?? "全部文件";
  const scope = JSON.stringify([parentId, offset, category, sortMode, debouncedQuery]);
  const { setSelectedIds, ...selection } = useFileSelection(items, scope);
  const { clearSelection, selectedItems } = selection;
  const previewableItems = useMemo(
    () =>
      items.filter(
        (item): item is Extract<FileListItem, { kind: "file" }> =>
          item.kind === "file" && !isArchivePreviewBlocked(item),
      ),
    [items],
  );
  const previewIndex = previewItem
    ? previewableItems.findIndex((item) => item._id === previewItem._id)
    : -1;
  const previewPosition =
    previewIndex >= 0
      ? { index: previewIndex, total: previewableItems.length }
      : undefined;

  useEffect(() => {
    if (!data?.breadcrumbs) return;
    const canonicalPath = buildFilePath(toRouteCrumbs(data.breadcrumbs));
    if (location.pathname !== canonicalPath) navigate(canonicalPath, { replace: true });
  }, [data?.breadcrumbs, location.pathname, navigate]);

  /** 新建后回到最近修改的第一页，确保可以直接编辑新文件夹。 */
  const resetQuery = () => {
    setSearchState("");
    setDebouncedQuery("");
    setCategoryState("all");
    setSortModeState("updated-desc");
    setOffset(0);
    clearSelection();
    writeFilePreferences({ category: "all", sortMode: "updated-desc" });
  };
  const actions = useFileManagerActions({
    items,
    moveTargets,
    offset,
    ownerId,
    parentId,
    selectedItems,
    setEditingId,
    setMoveOpen,
    setMoveTargets,
    setOffset,
    setSelectedIds,
    resetForCreate: resetQuery,
  });
  const access = useFileAccessActions({ setPreviewItem });

  /** 打开文件走预览资格校验，打开目录进入对应地址。 */
  const openItem = (item: FileListItem): void => {
    if (item.kind === "file") return access.preview(item);
    navigate(buildFilePath([...toRouteCrumbs(breadcrumbs), { id: item._id, name: item.name }]));
  };
  /** 从当前目录回到已有祖先层级。 */
  const navigateBreadcrumb = (_item: FileBreadcrumb, index: number) =>
    navigate(buildFilePath(toRouteCrumbs(breadcrumbs.slice(0, index + 1))));
  /** 过滤、搜索和排序不会沿用旧页选择。 */
  const updateQuery = (update: () => void) => {
    update();
    setOffset(0);
    clearSelection();
    setEditingId(null);
  };
  /** 翻页时退出行内编辑。 */
  const changePage = (nextOffset: number) => {
    setOffset(nextOffset);
    clearSelection();
    setEditingId(null);
  };

  /** 菜单、显式按钮、批量栏和按键共用一组真实动作。 */
  const run: RunFileAction = (action, targets) => {
    const first = targets[0];
    if (!first) return;
    switch (action) {
      case "open": openItem(first); break;
      case "rename": setEditingId(first._id); break;
      case "download": void access.download(first); break;
      case "share": void access.share(first); break;
      case "move": actions.openMove(targets); break;
      case "remove":
        if (targets.length === 1) actions.deleteOne(first);
        else actions.deleteSelected();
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
  const uploadTo = (
    files: File[],
    folderId: string | null,
    folderName?: string,
  ) => {
    if (files.length === 0) return;
    void createUploadTasks(files, folderId ?? undefined, folderName);
    setUploadOpen(true);
  };

  const drag = useFileDrag({ parentId, moveItems: actions.moveItems, uploadTo });

  /** 预览切换只遍历当前页可预览文件。 */
  const previewPrev = (): void => {
    if (previewIndex > 0) setPreviewItem(previewableItems[previewIndex - 1]);
  };
  /** 到达末尾不跳到下一页。 */
  const previewNext = (): void => {
    if (previewIndex >= 0 && previewIndex < previewableItems.length - 1) {
      setPreviewItem(previewableItems[previewIndex + 1]);
    }
  };

  return {
    ...actions,
    ...access,
    ...selection,
    ...drag,
    run,
    scope,
    activeUploads,
    breadcrumbs,
    category,
    clearFilters: () => {
      writeFilePreferences({ category: "all" });
      updateQuery(() => { setCategoryState("all"); setSearchState(""); setDebouncedQuery(""); });
    },
    currentFolderName,
    data,
    editingId,
    items,
    moveOpen,
    moveTargets,
    openItem,
    offset,
    parentId,
    previewItem,
    previewPosition,
    query,
    search,
    sortMode,
    stats: statsQuery.data,
    statsQuery,
    uploadOpen,
    navigateBreadcrumb,
    setEditingId,
    setMoveOpen,
    setOffset: changePage,
    setPreviewItem,
    setUploadOpen,
    setCategory: (next: FileCategory) => {
      writeFilePreferences({ category: next });
      updateQuery(() => setCategoryState(next));
    },
    setSearch: (next: string) => updateQuery(() => setSearchState(next)),
    setSortMode: (next: FileSortMode) => {
      writeFilePreferences({ sortMode: next });
      updateQuery(() => setSortModeState(next));
    },
    previewPrev,
    previewNext,
    upload: (files: File[]) => uploadTo(files, parentId ?? null, currentFolderName),
  };
}
