import type { Note } from "@/api/note";
import { toast } from "@/components/ui/toast";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { getNoteCascadeIds, getTopLevelSelectedNotes } from "@/lib/note/library";
import { purgeNoteAtom, restoreNoteAtom, trashNoteAtom } from "@/store/atom/note/noteTrashAtom";
import { useAtomValue } from "jotai";
import { useMemo, useState } from "react";
import { useConfirmation } from "@/hooks/useConfirmation";
import {
  useNoteSelection,
  type NoteSelection,
  type NoteSelectionMode,
} from "../../../hooks/useNoteSelection";
import { getNoteActionScope } from "../../../model/noteActionScope";
import {
  canRestoreTrashNotes,
  getTrashRows,
  type TrashSourceFilter,
  type TrashNoteRow,
} from "../model/trash";

type TrashOperation = "restore" | "purge";

/** 两种回收站视图各自持有筛选和勾选，使用相同的恢复约束与删除确认。 */
export interface NoteTrashController {
  rows: TrashNoteRow[];
  total: number;
  isError: boolean;
  isFetching: boolean;
  isLoading: boolean;
  refetch: () => Promise<unknown>;
  filterText: string;
  setFilterText: (value: string) => void;
  sourceFilter: TrashSourceFilter;
  setSourceFilter: (value: TrashSourceFilter) => void;
  selection: NoteSelection;
  topLevelCount: number;
  busy: boolean;
  restoreBlocked: boolean;
  restoreNotes: (targets: Note[]) => Promise<void>;
  confirmPurge: (targets: Note[]) => void;
}

/**
 * 读取完整回收站后判断真实父子约束，搜索和筛选不改变可恢复性。
 * @param mode 桌面目录按子树选择，独立回收站保持逐行选择。
 * @returns 按顶层去重的恢复与永久删除操作，以及界面需要的状态。
 */
export function useNoteTrashController(mode: NoteSelectionMode): NoteTrashController {
  const query = useAtomValue(trashNoteAtom);
  const { mutateAsync: restore } = useAtomValue(restoreNoteAtom);
  const { mutateAsync: purge } = useAtomValue(purgeNoteAtom);
  const [filterText, setFilterText] = useState("");
  const [sourceFilter, setSourceFilter] = useState<TrashSourceFilter>("all");
  const [busy, setBusy] = useState(false);
  const confirm = useConfirmation();

  const notes = useMemo(() => query.data ?? [], [query.data]);
  const rows = useMemo(
    () => getTrashRows({ filterText, notes, sourceFilter }),
    [filterText, notes, sourceFilter],
  );
  const visibleIds = useMemo(() => rows.map(({ note }) => note._id), [rows]);
  const selection = useNoteSelection(notes, visibleIds, mode);
  const { selectedNotes, removeFromSelection } = selection;
  const selectedRoots = useMemo(
    () => getTopLevelSelectedNotes(selectedNotes, notes),
    [notes, selectedNotes],
  );

  /**
   * 只提交每棵子树的根，成功项从选择中移除，失败项保留以便重试。
   * @param roots 去重后的顶层笔记。
   * @param operation 本次动作。
   * @param session 操作发起时的账号，永久删除沿用打开确认框时的会话。
   * @returns 本次操作及刷新完成。
   */
  const runOperation = async (
    roots: Note[],
    operation: TrashOperation,
    session = requireSession(),
  ): Promise<void> => {
    if (busy || !roots.length || !isCurrentSession(session)) return;
    const mutate = operation === "restore" ? restore : purge;
    const completed: string[] = [];
    setBusy(true);
    try {
      for (const note of roots) {
        try {
          await mutate({ noteId: note._id });
          completed.push(note._id);
        } catch {
          // 单项错误不阻塞其余子树，统一按失败数量反馈。
        }
        if (!isCurrentSession(session)) return;
      }

      if (completed.length) {
        const affected = new Set(getNoteCascadeIds(completed, notes));
        removeFromSelection(affected);
        const action = operation === "restore" ? "已恢复" : "已永久删除";
        toast.success(`${action} ${affected.size} 篇笔记`);
      }
      const failedCount = roots.length - completed.length;
      if (failedCount > 0) toast.error(`${failedCount} 个项目处理失败，请重试`);
      await query.refetch();
    } finally {
      if (isCurrentSession(session)) setBusy(false);
    }
  };

  /** 单行与批量恢复都必须满足原父级约束。 */
  const restoreNotes = async (targets: Note[]): Promise<void> => {
    const roots = getTopLevelSelectedNotes(targets, notes);
    if (!canRestoreTrashNotes(roots, notes)) {
      toast.warning("请先恢复仍在回收站中的父笔记");
      return;
    }
    await runOperation(roots, "restore");
  };

  /** 永久删除按实际影响范围确认，子树内隐藏的笔记也包含在内。 */
  const confirmPurge = (targets: Note[]): void => {
    if (busy || !targets.length) return;
    const session = requireSession();
    const scope = getNoteActionScope(targets, notes, visibleIds);
    confirm({
      title: "永久删除后无法恢复",
      content: `将彻底删除${scope.description}。此操作不可撤销。`,
      okText: "永久删除",
      cancelText: "取消",
      danger: true,
      onOk: () => runOperation(scope.roots, "purge", session),
    });
  };

  return {
    rows,
    total: notes.length,
    isError: query.isError,
    isFetching: query.isFetching,
    isLoading: query.isLoading,
    refetch: query.refetch,
    filterText,
    setFilterText,
    sourceFilter,
    setSourceFilter,
    selection,
    topLevelCount: selectedRoots.length,
    busy,
    restoreBlocked: !canRestoreTrashNotes(selectedRoots, notes),
    restoreNotes,
    confirmPurge,
  };
}
