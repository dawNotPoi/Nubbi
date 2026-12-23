import type { Note } from "@/api/note";
import type { NoteStatus } from "@shared/contracts/note";
import dayjs from "dayjs";
import "dayjs/locale/zh-cn";
import relativeTime from "dayjs/plugin/relativeTime";
import { compareNoteTitle, getNoteTime, normalizeNoteTitle } from "./hierarchy";

dayjs.extend(relativeTime);
dayjs.locale("zh-cn");

/** 笔记筛选、属性和列表共用的状态名称。 */
export const STATUS_LABELS: Record<NoteStatus, string> = {
  inbox: "收件箱",
  active: "正常",
  archived: "已归档",
};

/**
 * 列表只标记收件箱和已归档的笔记，常规笔记无需重复提示。
 * @param status 笔记的原始状态。
 * @returns 行内状态名称，返回空值时一并省略色点和分隔符。
 */
export function getNoteListStatusLabel(status: NoteStatus): string | null {
  return status === "inbox" || status === "archived" ? STATUS_LABELS[status] : null;
}

/** 目录使用的同级排序方式。 */
export type NoteLibrarySortMode = "name-asc" | "name-desc" | "updated-desc" | "updated-asc";

/** 搜索与发布状态筛选平铺显示，普通目录保留层级。 */
export type NoteLibraryViewMode = "tree" | "search";

/** 树形目录和搜索共用的行模型，树形视图补充兄弟节点和祖先引导线信息。 */
export type NoteLibraryRow = {
  note: Note;
  depth: number;
  hasChildren: boolean;
  /** 当前目录中直属子笔记的数量，直接取自已有的树索引。 */
  childCount: number;
  /** 同级列表是否已到末项，不受子树展开影响。 */
  lastSibling?: boolean;
  /** 仍有后续兄弟节点的祖先层级。 */
  continuingDepths?: number[];
  expanded: boolean;
  pathLabel?: string;
  matched: boolean;
};

/** 所有影响目录显示的查询条件，供工具栏和目录计算共用。 */
export type NoteLibraryFilters = {
  filterText: string;
  publishedFilter: "all" | "published" | "unpublished";
  sortMode: NoteLibrarySortMode;
  statusFilter: "all" | NoteStatus;
  tagsFilter: string[];
};

type NoteLibraryRowsOptions = NoteLibraryFilters & {
  expandedIds: string[];
  notes: Note[];
};

type NoteLibraryIndex = {
  childrenByParentId: Map<string | null, Note[]>;
  noteById: Map<string, Note>;
  roots: Note[];
};

/**
 * @param notes 待排序的同级笔记或搜索结果。
 * @param sortMode 排序方式。
 * @returns 排序后的副本，保留查询缓存的原有顺序。
 */
export const sortLibraryNotes = (notes: Note[], sortMode: NoteLibrarySortMode): Note[] => {
  return [...notes].sort((first, second) => {
    if (sortMode === "name-asc") return compareNoteTitle(first, second);
    if (sortMode === "name-desc") return compareNoteTitle(second, first);

    const firstTime = getNoteTime(first);
    const secondTime = getNoteTime(second);
    return sortMode === "updated-desc" ? secondTime - firstTime : firstTime - secondTime;
  });
};

/**
 * @param notes 需要匹配标题的笔记。
 * @param filterText 搜索词，空串表示保留全部笔记。
 * @param sortMode 结果排序方式。
 * @returns 匹配标题且已排序的结果。
 */
const filterAndSortLibraryNotes = (
  notes: Note[],
  filterText: string,
  sortMode: NoteLibrarySortMode,
): Note[] => {
  const keyword = filterText.trim().toLowerCase();
  const nextNotes = keyword
    ? notes.filter((note) => normalizeNoteTitle(note.title).toLowerCase().includes(keyword))
    : notes;

  return sortLibraryNotes(nextNotes, sortMode);
};

/**
 * 从完整笔记列表收集目标和所有后代，每个 ID 只计入一次。
 * @param noteIds 需要展开的根笔记。
 * @param notes 未经折叠与筛选的笔记。
 * @returns 当前操作实际覆盖的 ID。
 */
export const getNoteCascadeIds = (noteIds: string[], notes: Note[]): string[] => {
  if (noteIds.length === 0) return [];
  const childrenByParentId = new Map<string, string[]>();
  const collectedIds = new Set<string>();

  notes.forEach((note) => {
    if (!note.parentId) return;

    const children = childrenByParentId.get(note.parentId) ?? [];
    children.push(note._id);
    childrenByParentId.set(note.parentId, children);
  });

  /** 父子同时被选中时，共享已遍历的路径。 */
  const collect = (noteId: string): void => {
    if (collectedIds.has(noteId)) return;

    collectedIds.add(noteId);
    childrenByParentId.get(noteId)?.forEach(collect);
  };

  noteIds.forEach(collect);
  return Array.from(collectedIds);
};

/**
 * 父级请求已覆盖后代，批量操作只需发送最上层的笔记。
 * @param notes 用户指定的笔记。
 * @param allNotes 含父级在内的完整列表。
 * @returns 没有被所选祖先覆盖的笔记。
 */
export const getTopLevelSelectedNotes = (notes: Note[], allNotes: Note[]): Note[] => {
  const selectedIds = new Set(notes.map((note) => note._id));
  const parentByNoteId = new Map(allNotes.map((note) => [note._id, note.parentId ?? null]));

  return notes.filter((note) => {
    const visitedIds = new Set<string>([note._id]);
    let parentId = parentByNoteId.get(note._id) ?? null;

    while (parentId && !visitedIds.has(parentId)) {
      if (selectedIds.has(parentId)) return false;

      visitedIds.add(parentId);
      parentId = parentByNoteId.get(parentId) ?? null;
    }

    return true;
  });
};

/** 平铺结果只需要父路径与子项数，树形目录才需要逐层排序。 */
const buildNoteLibraryIndex = (notes: Note[], sortMode?: NoteLibrarySortMode): NoteLibraryIndex => {
  const noteById = new Map(notes.map((note) => [note._id, note]));
  const childrenByParentId = new Map<string | null, Note[]>();

  notes.forEach((note) => {
    const parentId = note.parentId && noteById.has(note.parentId) ? note.parentId : null;
    const siblings = childrenByParentId.get(parentId) ?? [];
    siblings.push(note);
    childrenByParentId.set(parentId, siblings);
  });

  if (sortMode) {
    childrenByParentId.forEach((siblings, parentId) => {
      childrenByParentId.set(parentId, sortLibraryNotes(siblings, sortMode));
    });
  }

  return {
    childrenByParentId,
    noteById,
    roots: childrenByParentId.get(null) ?? [],
  };
};

/**
 * 目录定位、搜索路径和回收站沿用同一套祖先遍历规则。
 * @param noteId 当前笔记。
 * @param noteById 本次允许追溯的完整笔记索引。
 * @returns 从根到直接父笔记的路径。遇到缺失或循环关系时停止。
 */
function getNoteAncestors(noteId: string, noteById: ReadonlyMap<string, Note>): Note[] {
  const ancestors: Note[] = [];
  const visited = new Set([noteId]);
  let parentId = noteById.get(noteId)?.parentId;

  while (parentId && !visited.has(parentId)) {
    const parent = noteById.get(parentId);
    if (!parent) break;
    ancestors.push(parent);
    visited.add(parentId);
    parentId = parent.parentId;
  }
  return ancestors.reverse();
}

/**
 * @param noteId 待定位的笔记。
 * @param notes 未经过滤的完整目录。
 * @returns 需要展开的祖先 ID，不含自身。
 */
export function getNoteAncestorIds(noteId: string, notes: Note[]): string[] {
  const noteById = new Map(notes.map((note) => [note._id, note]));
  return getNoteAncestors(noteId, noteById).map((note) => note._id);
}

/**
 * @param noteId 需要解释所在位置的笔记。
 * @param noteById 当前目录或回收站的笔记索引。
 * @returns 祖先标题拼接的路径，根级返回空串。
 */
export function getNotePathLabel(noteId: string, noteById: ReadonlyMap<string, Note>): string {
  return getNoteAncestors(noteId, noteById)
    .map((note) => normalizeNoteTitle(note.title))
    .join(" / ");
}

/** 展开扁平列表时保留同级边界，避免孙级展开后截断祖先的引导线。 */
const getTreeRows = (index: NoteLibraryIndex, expandedIds: string[]): NoteLibraryRow[] => {
  const expandedSet = new Set(expandedIds);
  const rows: NoteLibraryRow[] = [];

  /** 后续仍有兄弟节点的层级需要把引导线贯穿整个子树。 */
  const appendRows = (
    notes: Note[],
    depth: number,
    ancestorIds: Set<string>,
    continuingDepths: number[],
  ): void => {
    notes.forEach((note, position) => {
      if (ancestorIds.has(note._id)) return;

      const children = index.childrenByParentId.get(note._id) ?? [];
      const expanded = expandedSet.has(note._id);
      const lastSibling = position === notes.length - 1;
      rows.push({
        lastSibling,
        continuingDepths,
        depth,
        expanded,
        hasChildren: children.length > 0,
        childCount: children.length,
        matched: false,
        note,
      });

      if (expanded && children.length > 0) {
        appendRows(
          children,
          depth + 1,
          new Set([...ancestorIds, note._id]),
          depth > 0 && !lastSibling ? [...continuingDepths, depth] : continuingDepths,
        );
      }
    });
  };

  appendRows(index.roots, 0, new Set<string>(), []);
  return rows;
};

/** 从完整目录取路径，即使上级未发布，也能定位本篇所在的位置。 */
const getSearchRows = (notes: Note[], matches: Note[]): NoteLibraryRow[] => {
  const index = buildNoteLibraryIndex(notes);
  return matches.map((note) => {
    const children = index.childrenByParentId.get(note._id) ?? [];
    return {
      depth: 0,
      expanded: false,
      hasChildren: children.length > 0,
      childCount: children.length,
      matched: true,
      note,
      pathLabel: getNotePathLabel(note._id, index.noteById),
    };
  });
};

/**
 * 最近、目录与搜索共享相同的筛选语义。按开关状态查找，以便撤回暂时受密码保护的笔记。
 * @param notes 当前页签的候选笔记。
 * @param filters 已应用的状态、公开发布开关和标签条件。
 * @returns 不改变原有顺序的匹配项。
 */
export function filterLibraryNotes(
  notes: Note[],
  { statusFilter, publishedFilter, tagsFilter }: NoteLibraryFilters,
): Note[] {
  return notes.filter((note) => {
    if (statusFilter !== "all" && note.status !== statusFilter) return false;
    if (publishedFilter === "published" && !note.published) return false;
    if (publishedFilter === "unpublished" && note.published) return false;
    return !tagsFilter.length || tagsFilter.some((tag) => note.tags.includes(tag));
  });
}

/**
 * 发布范围以单篇为单位，不能因父级有相同状态且被收起而隐藏子笔记。
 * @param options 完整笔记、展开记录、查询条件与排序方式。
 * @returns 当前视图模式与可见的目录行。
 */
export const getNoteLibraryRows = ({
  expandedIds,
  notes,
  ...filters
}: NoteLibraryRowsOptions): { rows: NoteLibraryRow[]; viewMode: NoteLibraryViewMode } => {
  const { filterText, publishedFilter, sortMode } = filters;
  const filtered = filterLibraryNotes(notes, filters);
  if (filterText.trim() || publishedFilter !== "all") {
    const matches = filterAndSortLibraryNotes(filtered, filterText, sortMode);
    return { rows: getSearchRows(notes, matches), viewMode: "search" };
  }
  const index = buildNoteLibraryIndex(filtered, sortMode);
  return { rows: getTreeRows(index, expandedIds), viewMode: "tree" };
};

/**
 * @param notes 当前账号的完整笔记。
 * @returns 各标签及其使用次数，按名称排列。
 */
export const getAvailableLibraryTags = (notes: Note[]): { tag: string; count: number }[] => {
  const counts = new Map<string, number>();
  notes.forEach((note) => {
    note.tags.forEach((tag) => {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    });
  });
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => a.tag.localeCompare(b.tag));
};

/**
 * @param recentNotes 最近访问过的候选笔记。
 * @param allNotes 没有最近记录时可选的全部笔记。
 * @returns 按编辑时间降序排列的可选位置。
 */
export const getRecentTargetNotes = (recentNotes: Note[], allNotes: Note[]): Note[] => {
  const sourceNotes = recentNotes.length > 0 ? recentNotes : allNotes;
  return [...sourceNotes].sort((first, second) => getNoteTime(second) - getNoteTime(first));
};

/**
 * @param note 带有编辑或创建时间的笔记。
 * @returns 近期相对时间或具体日期，跨年时补全年份。
 */
export const formatNoteEditedTime = (note: Note): string => {
  const rawTime = note.updatedAt || note.createdAt;
  if (!rawTime) return "--";

  const editedAt = dayjs(rawTime);
  if (!editedAt.isValid()) return "--";

  const daysAgo = dayjs().diff(editedAt, "day");
  if (daysAgo < 14) return editedAt.fromNow();
  if (editedAt.year() === dayjs().year()) return editedAt.format("M月D日");
  return editedAt.format("YYYY年M月D日");
};
