import { requireSession } from "@/lib/auth/auth-navigation";
import { atomWithQuery } from "jotai-tanstack-query";
import { atom, type Atom } from "jotai";
import { noteKeys } from "@/lib/note/keys";
import { getAllNotes, getRecentNotes } from "../../../api/note";
import { queryClient } from "../../../utils/queryClient";

/** 侧栏展开状态由所有树节点共享，笔记库维护自己的展开范围。 */
const expandedNoteIdsAtom = atom<ReadonlySet<string>>(new Set<string>());

/**
 * 每个节点只订阅自己的展开结果，其他节点展开时这个布尔值保持不变。
 * @param noteId 当前树节点的笔记 ID。
 * @returns 由树节点在挂载期间保留的只读 atom。
 */
export function createNoteExpandedAtom(noteId: string): Atom<boolean> {
  return atom((get) => get(expandedNoteIdsAtom).has(noteId));
}

/** 箭头可以切换状态，拖动悬停与落点只允许展开，重复展开不会触发写入。 */
export const updateNoteExpansionAtom = atom(
  null,
  (get, set, noteId: string, action: "toggle" | "expand") => {
    const current = get(expandedNoteIdsAtom);
    const expanded = current.has(noteId);
    if (action === "expand" && expanded) return;
    const next = new Set(current);
    if (expanded) next.delete(noteId);
    else next.add(noteId);
    set(expandedNoteIdsAtom, next);
  },
);

/** 笔记库视图展开节点 ID 列表；不跨账号持久化资源 ID。 */
export const libraryExpandedNodesAtom = atom<string[]>([]);

/** 全部笔记列表查询 atom，缓存 2 分钟 */
export const allNotesAtom = atomWithQuery(
  () => {
    const authSession = requireSession();
    return {
      queryKey: noteKeys.allLists(authSession.user.id),
      queryFn: getAllNotes,
      staleTime: 2 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
    };
  },
  () => queryClient,
);

/** 最近编辑笔记列表查询 atom */
export const recentNoteAtom = atomWithQuery(() => {
  const authSession = requireSession();
  return {
    queryKey: noteKeys.recent(authSession.user.id),
    queryFn: getRecentNotes,
  };
});
