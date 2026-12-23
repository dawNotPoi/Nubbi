import { fetchFileStats, fileDirectoryQueryKey, fileStatsQueryKey, listFiles } from "@/api/file";
import type {
  FileBreadcrumb,
  FileCategory,
  FileListData,
  FileListItem,
  FileStats,
  FileTarget,
} from "@shared/contracts/file";
import { FILE_PAGE_SIZE, resolveSort, type FileSortMode } from "../model/file";
import {
  readFilePreferences,
  writeFilePreferences,
  type FilePreferences,
} from "../model/preferences";
import {
  buildFilePath,
  getFolderIdFromSplat,
  parseSplatToCrumbs,
  toRouteCrumbs,
} from "../model/routePath";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useFileSelection, type FileSelection } from "./useFileSelection";

const EMPTY_ITEMS: FileListItem[] = [];
const SEARCH_DEBOUNCE_MS = 250;
const DIRECTORY_STALE_TIME_MS = 30000;

/** 浏览路径只允许跳转到已有的祖先目录。 */
export interface FileNavigation {
  breadcrumbs: FileBreadcrumb[];
  navigateBreadcrumb: (index: number) => void;
}

/** 当前页可见内容与翻页状态，不向行组件暴露查询缓存。 */
export interface FileDirectory {
  items: FileListItem[];
  data: FileListData | undefined;
  offset: number;
  scope: string;
  parentId?: string;
  currentFolderName: string;
  isLoading: boolean;
  isFetching: boolean;
  error: string | null;
  refetch: () => void;
  setOffset: (offset: number) => void;
}

/** 目录列表刷新和用量刷新可以独立失败。 */
export interface FileStorage {
  stats: FileStats | undefined;
  isError: boolean;
  refetch: () => void;
}

/** 搜索、排序和类型变化后都应重置分页与选择。 */
export interface FileFilters {
  category: FileCategory;
  search: string;
  sortMode: FileSortMode;
  clearFilters: () => void;
  applyOptions: (options: FilePreferences) => void;
  setCategory: (category: FileCategory) => void;
  setSearch: (value: string) => void;
  setSortMode: (mode: FileSortMode) => void;
}

interface DirectoryState {
  directory: FileDirectory;
  navigation: FileNavigation;
  storage: FileStorage;
  filters: FileFilters;
  selection: FileSelection;
  editingId: string | null;
  setEditingId: Dispatch<SetStateAction<string | null>>;
  directoryChanged: boolean;
  removeFromPage: (operation: "delete" | "move", removed: FileTarget[]) => void;
  resetForCreate: () => void;
}

/**
 * 目录切换时同步清除上个目录的搜索、页码和编辑状态。查询键使用防抖后的搜索词。
 * @param ownerId 当前账号 ID，用于隔离列表与存储统计缓存。
 * @returns 目录、筛选、路径、用量及当前页的编辑和选择状态。
 */
export function useFileDirectory(ownerId: string): DirectoryState {
  const params = useParams();
  const splat = params["*"] ?? "";
  const parentId = getFolderIdFromSplat(splat);
  const navigate = useNavigate();
  const location = useLocation();
  const [preferences] = useState(readFilePreferences);
  const [search, setSearchState] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [category, setCategoryState] = useState<FileCategory>(preferences?.category ?? "all");
  const [sortMode, setSortModeState] = useState<FileSortMode>(
    preferences?.sortMode ?? "updated-desc",
  );
  const [offset, setOffset] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const sort = resolveSort(sortMode);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  const [previousParentId, setPreviousParentId] = useState(parentId);
  const directoryChanged = previousParentId !== parentId;
  if (directoryChanged) {
    setPreviousParentId(parentId);
    setOffset(0);
    setEditingId(null);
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
    staleTime: DIRECTORY_STALE_TIME_MS,
    refetchOnWindowFocus: false,
  });

  const statsQuery = useQuery({
    queryKey: fileStatsQueryKey(ownerId),
    queryFn: fetchFileStats,
    staleTime: DIRECTORY_STALE_TIME_MS,
    refetchOnWindowFocus: false,
  });

  const data = query.data;
  const items = data?.items ?? EMPTY_ITEMS;
  const fallbackBreadcrumbs: FileBreadcrumb[] = [
    { _id: null, name: "全部文件" },
    ...parseSplatToCrumbs(splat).map((item) => ({ _id: item.id, name: item.name })),
  ];
  const breadcrumbs = data?.breadcrumbs?.length ? data.breadcrumbs : fallbackBreadcrumbs;
  const currentFolderName = breadcrumbs[breadcrumbs.length - 1]?.name ?? "全部文件";
  const scope = JSON.stringify([parentId, offset, category, sortMode, debouncedQuery]);
  const { setSelectedIds, ...selection } = useFileSelection(items, scope);
  const { clearSelection } = selection;
  useEffect(() => {
    if (!data?.breadcrumbs) return;
    const canonicalPath = buildFilePath(toRouteCrumbs(data.breadcrumbs));
    // 从首页以单个目录标识进入时，补全祖先路径并保留手机返回来源。
    if (location.pathname !== canonicalPath) {
      void navigate(canonicalPath, { replace: true, state: location.state });
    }
  }, [data?.breadcrumbs, location.pathname, location.state, navigate]);

  /**
   * 删除后结束选择，部分移动时保留未成功的项目。若当前页已空则回退一页。
   * @param operation 本次移出当前页的原因。
   * @param removed 服务端确认已移出的顶层条目，不含其后代。
   * @returns 无返回值。
   */
  function removeFromPage(operation: "delete" | "move", removed: FileTarget[]): void {
    if (operation === "delete") {
      clearSelection();
      setEditingId(null);
    } else {
      const movedIds = new Set(removed.map((item) => item.id));
      setSelectedIds((current) => current.filter((id) => !movedIds.has(id)));
    }
    if (removed.length >= items.length && offset > 0) {
      setOffset(Math.max(0, offset - FILE_PAGE_SIZE));
    }
  }

  /** 新建后回到最近修改的第一页，确保可以直接编辑新文件夹。 */
  const resetForCreate = (): void => {
    setSearchState("");
    setDebouncedQuery("");
    setCategoryState("all");
    setSortModeState("updated-desc");
    setOffset(0);
    clearSelection();
    writeFilePreferences({ category: "all", sortMode: "updated-desc" });
  };
  /** 从当前目录回到已有祖先层级。 */
  const navigateBreadcrumb = (index: number): void => {
    void navigate(buildFilePath(toRouteCrumbs(breadcrumbs.slice(0, index + 1))));
  };
  /** 过滤、搜索和排序不会沿用旧页选择。 */
  const updateQuery = (update: () => void): void => {
    update();
    setOffset(0);
    clearSelection();
    setEditingId(null);
  };
  /** 翻页时退出行内编辑。 */
  const changePage = (nextOffset: number): void => {
    setOffset(nextOffset);
    clearSelection();
    setEditingId(null);
  };

  const filters: FileFilters = {
    category,
    search,
    sortMode,
    applyOptions: (options) => {
      if (options.category === category && options.sortMode === sortMode) return;
      writeFilePreferences(options);
      updateQuery(() => {
        setCategoryState(options.category);
        setSortModeState(options.sortMode);
      });
    },
    clearFilters: () => {
      writeFilePreferences({ category: "all" });
      updateQuery(() => {
        setCategoryState("all");
        setSearchState("");
        setDebouncedQuery("");
      });
    },
    setCategory: (next: FileCategory) => {
      writeFilePreferences({ category: next });
      updateQuery(() => setCategoryState(next));
    },
    setSearch: (next: string) => updateQuery(() => setSearchState(next)),
    setSortMode: (next: FileSortMode) => {
      writeFilePreferences({ sortMode: next });
      updateQuery(() => setSortModeState(next));
    },
  };
  return {
    directory: {
      data,
      items,
      offset,
      scope,
      parentId,
      currentFolderName,
      isLoading: query.isLoading,
      isFetching: query.isFetching,
      error: query.isError ? query.error.message || "文件列表加载失败" : null,
      refetch: () => void query.refetch(),
      setOffset: changePage,
    },
    storage: {
      stats: statsQuery.data,
      isError: statsQuery.isError,
      refetch: () => void statsQuery.refetch(),
    },
    navigation: { breadcrumbs, navigateBreadcrumb },
    filters,
    selection,
    editingId,
    setEditingId,
    directoryChanged,
    removeFromPage,
    resetForCreate,
  };
}
