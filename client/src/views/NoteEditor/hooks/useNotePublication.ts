import type { Note } from "@/api/note";
import { toast } from "@/components/ui/toast";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import type { NoteSaveStatus } from "@/lib/note/types";
import { publishNoteAtom } from "@/store/atom/note/noteMutationAtom";
import { useAtomValue } from "jotai";
import { useQueryClient } from "@tanstack/react-query";
import { noteKeys } from "@/lib/note/keys";
import { patchNoteDetailCache } from "@/lib/note/cache";
import { useRef } from "react";
import type { PublicationCheck } from "./useNoteDocument";

/** 发布开关显示服务端已确认的状态，密码保护与保存状态只影响当前可用操作。 */
export interface NotePublication {
  published: boolean;
  protectedByPassword: boolean;
  pending: boolean;
  disabled: boolean;
  description: string;
  change: (published: boolean) => Promise<void>;
}

/**
 * 新发布需要等待本地修改保存完成，已发布的笔记则始终允许撤回。
 * @param status 本篇标题、正文与属性的保存状态。
 * @returns 暂不可发布的原因，已保存时为空。
 */
function publicationBlocker(status: NoteSaveStatus): string {
  if (status === "conflict") return "请先处理版本冲突，再公开这篇笔记。";
  if (status === "error") return "笔记未保存成功，暂时无法发布。";
  if (status === "saving") return "正在保存，完成后即可发布。";
  return "";
}

/**
 * 由详情页持续订阅发布请求。关闭手机抽屉或桌面浮层不会中断写入与反馈。
 * @param note 当前笔记，尚未读取时没有可发布的目标。
 * @param status 当前笔记的保存状态，包含标签变更。
 * @param check 本次进入编辑器后与服务端核对的结果。
 * @returns 两端共用的发布状态和仅写入本篇的操作。
 */
export function useNotePublication(
  note: Pick<Note, "_id" | "published" | "password"> | null | undefined,
  status: NoteSaveStatus,
  check: PublicationCheck,
): NotePublication {
  const client = useQueryClient();
  const submitting = useRef(false);
  const { isPending, variables, mutateAsync } = useAtomValue(publishNoteAtom);
  const writing = isPending && variables?.noteId === note?._id;
  const pending = writing || check === "checking";
  const published = Boolean(note?.published);
  const protectedByPassword = Boolean(note?.password);
  const blocker = published ? "" : publicationBlocker(status);
  const cannotPublish = protectedByPassword || check === "failed" || Boolean(blocker);
  const disabled = !note || pending || (!published && cannotPublish);
  let description =
    blocker || "仅公开本篇。获授权的应用可对外展示已保存的内容，搜索引擎可能收录。关闭即可撤回。";
  if (protectedByPassword) {
    description = published
      ? "密码保护期间不会公开。关闭开关可避免移除密码后自动公开。"
      : "带密码的笔记不能公开。";
  }
  if (check === "failed") {
    description = published
      ? "无法确认最新发布状态，仍可关闭开关撤回。"
      : "无法确认最新发布状态，请重新打开笔记。";
  }
  if (check === "checking") description = "正在确认发布状态…";
  if (writing) description = published ? "正在撤回…" : "正在发布…";

  /**
   * 失败时保留已确认的状态，避免向其他账号显示上一次操作的提示。
   * @param next 用户选择的发布状态。
   * @returns 请求完成后结束。
   */
  async function change(next: boolean): Promise<void> {
    if (!note || disabled || submitting.current || next === published) return;
    submitting.current = true;
    const session = requireSession();
    try {
      const saved = await mutateAsync({ noteId: note._id, published: next });
      if (!isCurrentSession(session)) return;
      // 发布期间其他属性失败可能触发详情重读，旧快照不能覆盖已经确认的开关。
      const key = noteKeys.detail(session.user.id, note._id);
      if (!client.isFetching({ queryKey: key, exact: true })) return;
      await client.cancelQueries({ queryKey: key, exact: true });
      if (isCurrentSession(session)) {
        patchNoteDetailCache(client, session.user.id, note._id, { published: saved.published });
      }
    } catch {
      if (isCurrentSession(session)) toast.error(next ? "发布失败，请重试" : "撤回失败，请重试");
    } finally {
      submitting.current = false;
    }
  }

  return { published, protectedByPassword, pending, disabled, description, change };
}
