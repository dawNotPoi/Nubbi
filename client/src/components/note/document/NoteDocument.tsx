import type { Note } from "@/api/note";
import { DEFAULT_NOTE_TITLE } from "@/lib/note/hierarchy";
import clsx from "clsx";
import { ImagePlus, Tag } from "lucide-react";
import { type ReactElement, type ReactNode, useState } from "react";
import NoteCover from "./NoteCover";
import NoteTags from "./NoteTags";
import NoteTitleActionButton from "./NoteTitleActionButton";
import { DEFAULT_NOTE_COVER, DEFAULT_NOTE_TAG } from "./noteDefaults";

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
    <div className={draft ? "flex min-h-full flex-col" : undefined}>
      <NoteCover className="mb-2 shrink-0" data={data} editorOpen={coverEditorOpen} onEditorOpenChange={setCoverEditorOpen} onUpdate={onUpdate} />
      {outline}
      <div className={clsx(
        "mx-auto min-w-0",
        draft ? "flex w-full max-w-[840px] flex-1 flex-col md:px-6" : "w-full px-4 md:px-0",
        !draft && (wide ? "md:w-[min(1200px,calc(100%_-_96px))]" : "md:w-[min(780px,calc(100%_-_96px))]"),
        !draft && !data.cover && "pt-4 md:pt-10",
      )}>
        <div>
          <div
            className={clsx("group/title relative inline-grid max-w-full align-top", hasAddActions && (draft ? "pt-[30px]" : "md:pt-[30px]"))}
          >
            {hasAddActions ? (
              <div className={clsx("pointer-events-none absolute left-1 top-0 z-10 transition-opacity md:opacity-0 md:group-hover/title:opacity-100 md:group-focus-within/title:opacity-100", draft ? "pointer-coarse:opacity-100" : "hidden md:block")}>
                <div className="pointer-events-auto flex items-center gap-2">
                  {!data.cover ? (
                    <NoteTitleActionButton
                      icon={<ImagePlus className="size-4" />}
                      onClick={() => onUpdate({ cover: DEFAULT_NOTE_COVER })}
                    >
                      添加封面
                    </NoteTitleActionButton>
                  ) : null}
                  {data.tags.length === 0 ? (
                    <NoteTitleActionButton
                      icon={<Tag className="size-4" />}
                      onClick={() => onUpdate({ tags: [DEFAULT_NOTE_TAG] })}
                    >
                      添加标签
                    </NoteTitleActionButton>
                  ) : null}
                </div>
              </div>
            ) : null}
            <span
              aria-hidden="true"
              className="invisible col-start-1 row-start-1 max-w-full overflow-hidden whitespace-pre px-1 text-[30px] font-semibold leading-[1.2] tracking-[-0.015em] md:px-2 md:text-[42px] md:leading-[1.15]"
            >
              {title || DEFAULT_NOTE_TITLE}
            </span>
            <input
              autoFocus={draft}
              className="col-start-1 row-start-1 min-w-0 bg-transparent px-1 text-[30px] font-semibold leading-[1.2] tracking-[-0.015em] outline-none md:px-2 md:text-[42px] md:leading-[1.15]"
              onChange={(event) => onTitleChange(event.target.value)}
              placeholder={DEFAULT_NOTE_TITLE}
              value={title}
            />
          </div>
          <NoteTags data={data} onUpdate={onUpdate} />
        </div>
        {children}
      </div>
    </div>
  );
}
