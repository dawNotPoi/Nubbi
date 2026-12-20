import type { Note } from "@/api/note";
import { DEFAULT_NOTE_TITLE } from "@/lib/note/hierarchy";
import clsx from "clsx";
import { ImagePlus } from "lucide-react";
import type { Editor } from "@tiptap/core";
import { type ReactElement, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import NoteCover from "./NoteCover";
import NoteTags from "./NoteTags";
import NoteTitleActionButton from "./NoteTitleActionButton";
import { DEFAULT_NOTE_COVER } from "../noteDefaults";
import "./style.css";

type NoteDocumentProps = {
  data: Note;
  title: string;
  /** 正文按需加载完成前可为空，标题回车时接续焦点。 */
  editor: Editor | null;
  onTitleChange: (title: string) => void;
  onUpdate: (properties: Partial<Pick<Note, "cover" | "tags">>) => void;
  children: ReactNode;
  outline?: ReactNode;
  draft?: boolean;
  /** 完整页可从属性抽屉打开同一封面编辑器，草稿弹窗保留内部开关。 */
  coverEditorOpen?: boolean;
  onCoverEditorOpenChange?: (open: boolean) => void;
  tagsOpen?: boolean;
  onTagsOpenChange?: (open: boolean) => void;
};

/**
 * 封面独立铺满文档上方，标题、标签与编辑器共享下方的滚动区域。
 * @param props 当前笔记、标题、属性保存回调及正文内容。
 * @returns 包含封面、标题、标签和正文的文档。
 */
export default function NoteDocument({
  data,
  title,
  editor,
  onTitleChange,
  onUpdate,
  children,
  outline,
  draft = false,
  coverEditorOpen,
  onCoverEditorOpenChange,
  tagsOpen,
  onTagsOpenChange,
}: NoteDocumentProps): ReactElement {
  const [localCoverOpen, setLocalCoverOpen] = useState(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const waitingForBody = useRef(false);

  /** 延迟加载时只保留用户仍停留在标题内的这次跳转。 */
  const focusBody = useCallback((): void => {
    waitingForBody.current = !editor || editor.isDestroyed || !editor.view.dom.isConnected;
    if (!waitingForBody.current) editor?.commands.focus("start");
  }, [editor]);

  useEffect(() => {
    const input = titleRef.current;
    if (!input) return;
    if (waitingForBody.current && document.activeElement === input) focusBody();

    /** 部分软键盘只发出换行意图，没有可识别的 Enter 键。 */
    function handleLineBreak(event: InputEvent): void {
      if (event.isComposing || !["insertLineBreak", "insertParagraph"].includes(event.inputType))
        return;
      event.preventDefault();
      focusBody();
    }
    input.addEventListener("beforeinput", handleLineBreak);
    return () => input.removeEventListener("beforeinput", handleLineBreak);
  }, [focusBody]);
  return (
    <div className={clsx("note-document", draft && "note-document--draft")}>
      <NoteCover
        data={data}
        editorOpen={coverEditorOpen ?? localCoverOpen}
        onEditorOpenChange={onCoverEditorOpenChange ?? setLocalCoverOpen}
        onUpdate={onUpdate}
      />
      <div
        className={clsx(
          "note-document__body",
          !draft && "pb-[max(28px,env(safe-area-inset-bottom))] md:pb-10",
        )}
        data-note-scroll-container
        data-editor-scroll-container
      >
        {outline}
        <article className="note-document__column" data-editor-document>
          <header className="note-document__header">
            <div className="note-document__title" data-editor-title>
              <span aria-hidden="true">{title || DEFAULT_NOTE_TITLE}</span>
              <textarea
                ref={titleRef}
                aria-label="笔记标题"
                enterKeyHint="next"
                autoFocus={draft}
                onBlur={() => {
                  waitingForBody.current = false;
                }}
                onChange={(event) => onTitleChange(event.target.value.replace(/[\r\n]/g, ""))}
                onKeyDown={(event) => {
                  if (
                    event.key !== "Enter" ||
                    event.nativeEvent.isComposing ||
                    event.nativeEvent.keyCode === 229
                  )
                    return;
                  event.preventDefault();
                  focusBody();
                }}
                placeholder={DEFAULT_NOTE_TITLE}
                rows={1}
                value={title}
              />
            </div>
            <div
              className={clsx(
                "flex flex-wrap gap-1",
                data.tags.length ? "mt-3 flex-col items-start" : "mt-2 items-center",
                !draft && !data.tags.length && !tagsOpen && "max-md:hidden",
              )}
            >
              <NoteTags
                data={data}
                onUpdate={onUpdate}
                open={tagsOpen}
                onOpenChange={onTagsOpenChange}
              />
              {!data.cover && (
                <NoteTitleActionButton
                  className={clsx(!draft && "max-md:hidden")}
                  icon={<ImagePlus />}
                  onClick={() => onUpdate({ cover: DEFAULT_NOTE_COVER })}
                >
                  添加封面
                </NoteTitleActionButton>
              )}
            </div>
          </header>
          {children}
        </article>
      </div>
    </div>
  );
}
