import type { NoteWithContent, updateNoteContent, updateNoteProperties } from "@/api/note";
import type { AuthSession } from "@/lib/auth/auth-client";
import { isCurrentSession } from "@/lib/auth/auth-navigation";
import { queryClient } from "@/utils/queryClient";
import { patchNoteTreeCache } from "./cache";
import { readRecoveryDraft, writeRecoveryDraft } from "./draftRecovery";
import type { NoteSaveStatus, UpdateNotePropertiesVariables } from "./types";

type Field = "content" | "title";
type Writers = {
  content: typeof updateNoteContent;
  title: (input: UpdateNotePropertiesVariables) => ReturnType<typeof updateNoteProperties>;
};

const drafts = new Map<string, EditorDraft>();

/** 一篇笔记在本标签页内的最新编辑与单个在途写入。 */
class EditorDraft {
  pending: Partial<Record<Field, string>> = {};
  private failed = new Set<Field>();
  private writing?: Field;
  private attemptedContent?: string;
  private edited = false;
  private timers: Partial<Record<Field, ReturnType<typeof setTimeout>>> = {};
  private listeners = new Set<() => void>();
  private baseContent: string;
  private revision: number;
  private conflict = false;
  private checkpointed = false;

  /** 从已加载的详情和同一会话的恢复记录建立草稿。 */
  constructor(
    private key: string,
    private session: AuthSession,
    private remote: NoteWithContent,
    private writers: Writers,
    private created?: Promise<boolean>,
  ) {
    this.baseContent = remote.content ?? "";
    this.revision = remote.contentRevision ?? 0;
    const recovery = readRecoveryDraft(session, remote._id);
    if (!recovery) return;
    this.edited = true;
    this.checkpointed = true;
    if (recovery.title !== undefined && recovery.title !== remote.title)
      this.pending.title = recovery.title;
    const stillInFlight =
      recovery.baseRevision === this.revision && recovery.attemptedContent !== undefined;
    if (
      recovery.content !== undefined &&
      (recovery.content !== this.baseContent || stillInFlight)
    ) {
      this.pending.content = recovery.content;
      if (stillInFlight) this.attemptedContent = recovery.attemptedContent;
      this.conflict =
        recovery.baseRevision !== this.revision &&
        !(
          recovery.baseRevision + 1 === this.revision &&
          recovery.attemptedContent === this.baseContent
        );
      if (this.conflict) this.revision = recovery.baseRevision;
    }
    this.checkpoint();
  }

  /** 当前最新的本地值优先于详情缓存。 */
  get title(): string {
    return this.pending.title ?? this.remote.title;
  }
  /** 冲突或保存期间继续展示用户输入。 */
  get content(): string {
    return this.pending.content ?? this.remote.content ?? "";
  }
  /** 失败、冲突及待写入字段都有明确的保存状态。 */
  get status(): NoteSaveStatus {
    if (this.conflict) return "conflict";
    if (this.failed.size) return "error";
    if (this.writing || this.pending.title !== undefined || this.pending.content !== undefined)
      return "saving";
    return this.edited ? "saved" : "idle";
  }

  /** 接收详情刷新，保留正在编辑的字段及其起始版本。 */
  sync(note: NoteWithContent): void {
    const revision = note.contentRevision ?? 0;
    if (revision < (this.remote.contentRevision ?? 0)) return;
    this.remote = note;
    if (this.pending.content === undefined) {
      this.revision = revision;
      this.baseContent = note.content ?? "";
    }
    this.notify();
  }

  /** 订阅同一草稿，最后一个视图离开时立即提交并记录恢复点。 */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    listener();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size) return;
      this.checkpoint();
      void this.flush();
    };
  }

  /** 每次只保留该字段最后一次输入。 */
  edit(field: Field, value: string): void {
    if (!isCurrentSession(this.session)) return;
    this.edited = true;
    this.failed.clear();
    this.pending[field] = value;
    if (field === "title") {
      patchNoteTreeCache(queryClient, this.session.user.id, this.remote.parentId, this.remote._id, {
        title: value,
      });
    } else if (
      !this.conflict &&
      this.attemptedContent === undefined &&
      value === this.baseContent
    ) {
      delete this.pending.content;
      this.revision = this.remote.contentRevision ?? 0;
      this.baseContent = this.remote.content ?? "";
    }
    clearTimeout(this.timers[field]);
    this.timers[field] = setTimeout(() => void this.flush(), field === "title" ? 300 : 800);
    this.notify();
  }

  /** 刷新或离开前写入尚未确认的字段。 */
  checkpoint(): boolean {
    if (!isCurrentSession(this.session)) return true;
    const hasDraft = this.pending.title !== undefined || this.pending.content !== undefined;
    if (!hasDraft && !this.checkpointed) return true;
    this.checkpointed = hasDraft;
    const stored = writeRecoveryDraft(
      this.session,
      this.remote._id,
      hasDraft
        ? {
            ...this.pending,
            baseRevision: this.revision,
            attemptedContent: this.attemptedContent,
          }
        : null,
    );
    return stored || !hasDraft;
  }

  /** 复制完成后仅替换已备份的正文，保留标题修改。 */
  loadRemoteAfterBackup(content: string): boolean {
    if (!this.conflict || this.content !== content || !isCurrentSession(this.session)) return false;
    this.conflict = false;
    this.attemptedContent = undefined;
    delete this.pending.content;
    this.sync(this.remote);
    this.checkpoint();
    return true;
  }

  /** 同篇串行写入；失败时只接着处理较新的编辑或另一字段。 */
  async flush(): Promise<void> {
    clearTimeout(this.timers.title);
    clearTimeout(this.timers.content);
    if (this.writing) return;
    while (isCurrentSession(this.session)) {
      let field: Field;
      if (this.pending.title !== undefined && !this.failed.has("title")) field = "title";
      else if (this.pending.content !== undefined && !this.conflict && !this.failed.has("content"))
        field = "content";
      else break;
      let value = this.pending[field];
      this.writing = field;
      try {
        if (this.created) {
          if (!(await this.created)) {
            this.failed.add(field);
            continue;
          }
          this.created = undefined;
          value = this.pending[field];
        }
        if (!isCurrentSession(this.session)) return;
        if (value === undefined) continue;
        if (field === "title") {
          const savedNote = await this.writers.title({
            noteId: this.remote._id,
            parentId: this.remote.parentId,
            properties: { title: value },
          });
          if (!savedNote) throw new Error("保存响应缺少标题");
          this.remote = { ...this.remote, title: savedNote.title };
        } else if (!(await this.saveContent(value))) {
          continue;
        }
        if (this.pending[field] === value) {
          delete this.pending[field];
          if (field === "content") {
            this.revision = this.remote.contentRevision ?? 0;
            this.baseContent = this.remote.content ?? "";
          }
        }
      } catch {
        if (this.pending[field] === value) this.failed.add(field);
      } finally {
        this.writing = undefined;
        if (isCurrentSession(this.session)) {
          if (this.checkpointed || this.failed.size || this.conflict) this.checkpoint();
          this.notify();
        }
      }
    }
    if (!this.listeners.size && this.checkpoint()) drafts.delete(this.key);
  }

  /** 修订号核对上次结果不明的写入；遇到其他正文则保留冲突草稿。 */
  private async saveContent(value: string): Promise<boolean> {
    const previousAttempt = this.attemptedContent;
    this.attemptedContent = value;
    const result = await this.writers.content({
      noteId: this.remote._id,
      content: value,
      baseContentRevision: this.revision,
    });
    const note = result?.note;
    if (!note) throw new Error("保存响应缺少正文");
    const actual = note.content ?? "";
    const previousLanded = note.contentRevision === this.revision + 1 && actual === previousAttempt;
    if ((note.contentRevision ?? 0) >= (this.remote.contentRevision ?? 0)) {
      this.remote = { ...this.remote, content: actual, contentRevision: note.contentRevision };
    }
    this.attemptedContent = undefined;
    if (!result.accepted && actual !== value && !previousLanded) {
      this.conflict = true;
      return false;
    }
    this.baseContent = actual;
    this.revision = note.contentRevision ?? 0;
    return result.accepted || actual === value;
  }

  /** 更新所有仍在显示本篇笔记的视图。 */
  private notify(): void {
    this.listeners.forEach((listener) => listener());
  }
}

/**
 * 弹窗与完整页面按同一身份和笔记编号接回正在保存的草稿。
 * @param session 当前登录会话。
 * @param note 当前笔记详情。
 * @param writers 标题和正文的缓存感知写入方法。
 * @param created 新建笔记的创建结果。
 * @returns 当前笔记的编辑草稿。
 */
export function openEditorDraft(
  session: AuthSession,
  note: NoteWithContent,
  writers: Writers,
  created?: Promise<boolean>,
): EditorDraft {
  const key = `${session.user.id}:${session.session.id}:${note._id}`;
  const existing = drafts.get(key);
  if (existing) return existing;
  const draft = new EditorDraft(key, session, note, writers, created);
  drafts.set(key, draft);
  return draft;
}
