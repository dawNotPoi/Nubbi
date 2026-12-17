import type { Note } from "@/api/note";
import { DEFAULT_NOTE_TITLE } from "@/lib/note/hierarchy";
import clsx from "clsx";
import { ImagePlus } from "lucide-react";
import { type ReactElement, type ReactNode, useState } from "react";
import NoteCover from "./NoteCover";
import NoteTags from "./NoteTags";
import NoteTitleActionButton from "./NoteTitleActionButton";
import { DEFAULT_NOTE_COVER } from "../noteDefaults";
import "./style.css";

type NoteDocumentProps = {
  data: Note;
  title: string;
  onTitleChange: (title: string) => void;
  onUpdate: (properties: Partial<Pick<Note, "cover" | "tags">>) => void;
  children: ReactNode;
  outline?: ReactNode;
  draft?: boolean;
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
  onTitleChange,
  onUpdate,
  children,
  outline,
  draft = false,
  tagsOpen,
  onTagsOpenChange,
}: NoteDocumentProps): ReactElement {
  const [coverEditorOpen, setCoverEditorOpen] = useState(false);
  return (
    <div className={clsx("note-document", draft && "note-document--draft")}>
      <NoteCover
        data={data}
        editorOpen={coverEditorOpen}
        onEditorOpenChange={setCoverEditorOpen}
        onUpdate={onUpdate}
      />
      <div
        className={clsx(
          "note-document__body",
          !draft && "pb-[max(28px,env(safe-area-inset-bottom))] md:pb-10",
        )}
        data-note-scroll-container
      >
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
                  if (event.key === "Enter" && !event.nativeEvent.isComposing)
                    event.preventDefault();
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
