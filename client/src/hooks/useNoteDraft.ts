import type { NoteWithContent } from "@/api/note";
import { requireSession } from "@/lib/auth/auth-navigation";
import { openEditorDraft } from "@/lib/note/editorDraft";
import {
  updateNoteContentAtom,
  updateNotePropertiesAtom,
} from "@/store/atom/note/noteMutationAtom";
import { useAtomValue } from "jotai";
import { useEffect, useEffectEvent, useState } from "react";

/**
 * 把当前编辑视图接到对应笔记的保存队列，离开页面前记录未确认的修改。
 * @param note 当前笔记，未加载或弹窗关闭时为空。
 * @param created 弹窗中新笔记的创建结果。
 * @returns 可以编辑和观察的本篇草稿。
 */
export function useNoteDraft(
  note?: NoteWithContent,
  created?: Promise<boolean>,
): ReturnType<typeof openEditorDraft> | undefined {
  const { mutateAsync: content } = useAtomValue(updateNoteContentAtom);
  const { mutateAsync: title } = useAtomValue(updateNotePropertiesAtom);
  const [attached, setAttached] = useState<{
    id: string;
    draft: ReturnType<typeof openEditorDraft>;
  }>();
  const id = note?._id;
  if (attached && attached.id !== id) setAttached(undefined);
  const attach = useEffectEvent(
    () => note && openEditorDraft(requireSession(), note, { content, title }, created),
  );

  useEffect(() => {
    const draft = attach();
    if (!draft || !id) return;
    const unsubscribe = draft.subscribe(() => setAttached({ id, draft }));
    void draft.flush();
    /** 标签页存储不可用时，请浏览器确认离开。 */
    function beforeUnload(event: BeforeUnloadEvent): void {
      if (draft && !draft.checkpoint()) {
        event.preventDefault();
        event.returnValue = true;
      }
    }
    /**
     * 在页面隐藏时保存当前笔记的恢复信息。
     * @returns 本次草稿检查的结果。
     */
    const checkpoint = () => draft.checkpoint();
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("pagehide", checkpoint);
    return () => {
      unsubscribe();
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("pagehide", checkpoint);
    };
  }, [id]);

  const draft = id && attached?.id === id ? attached.draft : undefined;
  useEffect(() => {
    if (draft && note && !created) draft.sync(note);
  }, [created, draft, note]);
  return draft;
}
