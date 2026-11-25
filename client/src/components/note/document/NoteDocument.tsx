import type { Note } from "@/api/note";
import { DEFAULT_NOTE_TITLE } from "@/lib/note/hierarchy";
import clsx from "clsx";
import { ImagePlus, Tag } from "lucide-react";
import { type ReactElement, type ReactNode, useState } from "react";
import NoteCover from "./NoteCover";
import NoteTags from "./NoteTags";
import NoteTitleActionButton from "./NoteTitleActionButton";
import { DEFAULT_NOTE_COVER, DEFAULT_NOTE_TAG } from "./noteDefaults";
import "./document.css";

type NoteDocumentProps = {
  data: Note;
  title: string;
  onTitleChange: (title: string) => void;
  onUpdate: (properties: Partial<Pick<Note, "cover" | "tags">>) => void;
  children: ReactNode;
  outline?: ReactNode;
  draft?: boolean;
  wide?: boolean;
};

/**
 * 组合整篇可编辑笔记，由页面或弹窗提供正文编辑器和唯一的文档滚动容器。
 * @param props 当前笔记、标题、属性保存回调及正文内容。
 * @returns 包含封面、标题、标签和正文的文档。
 */
export function NoteDocument({
  data, title, onTitleChange, onUpdate, children, outline, draft = false, wide = false,
}: NoteDocumentProps): ReactElement {
  const [coverEditorOpen, setCoverEditorOpen] = useState(false);
  const hasAddActions = !data.cover || data.tags.length === 0;
  return (
    <div className={clsx("note-document", draft && "note-document--draft", wide && "note-document--wide")}>
      <NoteCover data={data} editorOpen={coverEditorOpen} onEditorOpenChange={setCoverEditorOpen} onUpdate={onUpdate} />
      {outline}
      <article className="note-document__column">
        <header className="note-document__header">
          <div className="note-document__title">
            <span aria-hidden="true">{title || DEFAULT_NOTE_TITLE}</span>
            <textarea
              aria-label="笔记标题"
              autoFocus={draft}
              onChange={(event) => onTitleChange(event.target.value.replace(/[\r\n]/g, ""))}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
              }}
              placeholder={DEFAULT_NOTE_TITLE}
              rows={1}
              value={title}
            />
          </div>
          <NoteTags data={data} onUpdate={onUpdate} />
          {hasAddActions && (
            <div className={clsx("mt-2 flex flex-wrap items-center gap-1", !draft && "max-md:hidden")}>
              {!data.cover && (
                <NoteTitleActionButton icon={<ImagePlus />} onClick={() => onUpdate({ cover: DEFAULT_NOTE_COVER })}>
                  添加封面
                </NoteTitleActionButton>
              )}
              {!data.tags.length && (
                <NoteTitleActionButton icon={<Tag />} onClick={() => onUpdate({ tags: [DEFAULT_NOTE_TAG] })}>
                  添加标签
                </NoteTitleActionButton>
              )}
            </div>
          )}
        </header>
        {children}
      </article>
    </div>
  );
}
