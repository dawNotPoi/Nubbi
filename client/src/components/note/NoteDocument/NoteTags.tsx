import type { Note, UpdateNotePropertiesInput } from "@/api/note";
import { NoteTag } from "@/components/note/NoteTag";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useIsMobile } from "@/hooks/useIsMobile";
import { tagCatalogAtom } from "@/store/atom/tagAtom";
import { useAtomValue } from "jotai";
import { Tag } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactElement } from "react";

type NoteTagsProps = {
  data: Note;
  /** 草稿中的标签面板仅保留候选与状态反馈。 */
  draft: boolean;
  onUpdate: (properties: UpdateNotePropertiesInput) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/**
 * @param name 标签名称同时作为目录值与显示名。
 * @returns 选择器选项。
 */
function tagOption(name: string) {
  return { value: name, label: name };
}

/**
 * 将笔记的标签目录、配色和属性保存接入共享选择器。
 * @param props 当前笔记、属性回调与编辑状态。
 * @returns 笔记文档中的标签栏。
 */
export default function NoteTags({
  data,
  draft,
  onUpdate,
  open,
  onOpenChange,
  className,
}: NoteTagsProps): ReactElement {
  const [localOpen, setLocalOpen] = useState(false);
  const editing = open ?? localOpen;
  const mobile = useIsMobile();
  const group = useRef<HTMLDivElement>(null);
  const catalog = useAtomValue(tagCatalogAtom);

  // 只在打开或换行后为候选区让出空间，不在文档滚动时反复调整。
  useLayoutEffect(() => {
    const anchor = group.current;
    const scroller = anchor?.closest<HTMLElement>("[data-note-scroll-container]");
    if (!editing || mobile || !anchor || !scroller) return;
    /**
     * @returns 在文章自身的滚动范围内为列表留出可见高度。
     */
    function makeRoom(): void {
      if (!scroller || !anchor) return;
      const space = Math.min(200, scroller.clientHeight / 2);
      const missing =
        anchor.getBoundingClientRect().bottom + space - scroller.getBoundingClientRect().bottom;
      if (missing > 0) scroller.scrollTop += missing;
    }
    const observer = new ResizeObserver(makeRoom);
    observer.observe(anchor);
    return () => observer.disconnect();
  }, [editing, mobile]);

  return (
    <SearchableSelect
      multiple
      showAddButton={false}
      maxVisibleLines={3}
      label="标签"
      title="笔记标签"
      anchorRef={group}
      className={className}
      placeholder={
        <>
          <Tag aria-hidden="true" className="size-3.5" />
          添加标签
        </>
      }
      options={(catalog.data ?? []).map((tag) => tagOption(tag.name))}
      value={data.tags}
      onValueChange={(tags) => onUpdate({ tags })}
      open={editing}
      onOpenChange={onOpenChange ?? setLocalOpen}
      renderOption={(option, removable) => (
        <NoteTag name={option.value} removable={removable} className="note-document-tag" />
      )}
      groupLabels={{ selected: "本篇已选", available: "可添加", matches: "匹配标签" }}
      createOption={catalog.isSuccess ? tagOption : undefined}
      emptyMessage={catalog.isPending ? "正在加载标签…" : draft ? "暂无标签" : "输入名称创建标签"}
      feedback={
        catalog.isError && (
          <button
            type="button"
            className="p-2 text-left text-sm text-text-muted row-feedback max-md:min-h-11"
            onClick={() => void catalog.refetch()}
          >
            标签加载失败，点击重试
          </button>
        )
      }
      footer={draft ? undefined : "选择或创建一个标签"}
    />
  );
}
