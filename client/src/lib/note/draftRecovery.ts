import type { AuthSession } from "@/lib/auth/auth-client";

/** 只记录尚未确认的字段；旧草稿只有正文和修订号。 */
export interface NoteRecoveryDraft {
  content?: string;
  title?: string;
  attemptedContent?: string;
  baseRevision: number;
}

/** 按登录会话和笔记区分同一标签页内的草稿。 */
function recoveryKey(session: AuthSession, noteId: string): string {
  return `nubbi:note-draft:${session.user.id}:${session.session.id}:${noteId}`;
}

/**
 * 读取当前标签页先前保留的编辑草稿。
 * @param session 当前登录会话。
 * @param noteId 笔记编号。
 * @returns 可恢复的草稿，或空值。
 */
export function readRecoveryDraft(session: AuthSession, noteId: string): NoteRecoveryDraft | null {
  try {
    const entry = sessionStorage.getItem(recoveryKey(session, noteId));
    if (!entry) return null;
    const draft = JSON.parse(entry);
    if (!draft || !Number.isInteger(draft.baseRevision)) return null;
    const content = typeof draft.content === "string" ? draft.content : undefined;
    const title = typeof draft.title === "string" ? draft.title : undefined;
    if (content === undefined && title === undefined) return null;
    return {
      content,
      title,
      baseRevision: draft.baseRevision,
      attemptedContent:
        typeof draft.attemptedContent === "string" ? draft.attemptedContent : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * 在离开页面时保留待确认的字段，保存确认后清除。
 * @param session 草稿所属登录会话。
 * @param noteId 笔记编号。
 * @param draft 待保留的草稿，空值表示清除。
 * @returns 浏览器是否接受了存储操作。
 */
export function writeRecoveryDraft(
  session: AuthSession,
  noteId: string,
  draft: NoteRecoveryDraft | null,
): boolean {
  try {
    const key = recoveryKey(session, noteId);
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
