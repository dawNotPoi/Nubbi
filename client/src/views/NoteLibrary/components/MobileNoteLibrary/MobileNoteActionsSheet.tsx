import type { Note } from "@/api/note";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetRow,
  SheetSeparator,
  SheetTitle,
} from "@/components/ui/sheet";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { FolderInput, LocateFixed, Pencil, Rows3, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { Button } from "@/components/ui/button";

type MobileNoteActionsSheetProps = {
  note: Note;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (note: Note) => void;
  onMove: (note: Note) => void;
  onRename: (note: Note, title: string) => void;
  onSelect: (note: Note) => void;
  onReveal?: (note: Note) => void;
};

/**
 * @param props 面板数据及操作回调。
 * @returns 随面板挂载的操作表单。
 */
export function MobileNoteActionsSheet(props: MobileNoteActionsSheetProps): ReactElement {
  const revealAfterClose = useRef(false);
  /** 在关闭动画结束后再展开目录，防止抽屉抢回目标行的焦点。 */
  const requestReveal = (): void => {
    revealAfterClose.current = true;
  };
  return (
    <Sheet
      open={props.open}
      onOpenChange={props.onOpenChange}
      onOpenChangeComplete={(visible) => {
        if (visible || !revealAfterClose.current) return;
        revealAfterClose.current = false;
        props.onReveal?.(props.note);
      }}
    >
      <SheetContent showClose>
        <NoteActionsForm
          key={JSON.stringify([props.note._id, props.note.title])}
          {...props}
          onReveal={props.onReveal ? requestReveal : undefined}
        />
      </SheetContent>
    </Sheet>
  );
}

/**
 * @param props 当前面板的数据与操作。
 * @returns 本次打开期间的表单内容。
 */
function NoteActionsForm({
  note,
  onDelete,
  onMove,
  onOpenChange,
  onRename,
  onReveal,
  onSelect,
}: MobileNoteActionsSheetProps): ReactElement {
  const [mode, setMode] = useState<"actions" | "rename">("actions");
  const [draftTitle, setDraftTitle] = useState(normalizeNoteTitle(note.title));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode !== "rename") return;
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, [mode]);

  /**
   * @param action 收起当前面板后交给目录处理的动作。
   * @returns 无返回值。
   */
  const closeThen = (action: () => void): void => {
    onOpenChange(false);
    action();
  };

  /**
   * 标题规范化后未改变时跳过写入。
   * @returns 无返回值。
   */
  const saveRename = (): void => {
    const nextTitle = normalizeNoteTitle(draftTitle);
    if (nextTitle !== normalizeNoteTitle(note.title)) onRename(note, nextTitle);
    onOpenChange(false);
  };

  return (
    <>
      {mode === "rename" ? (
        <>
          <SheetHeader>
            <SheetTitle>重命名</SheetTitle>
            <SheetDescription className="sr-only">{normalizeNoteTitle(note.title)}</SheetDescription>
          </SheetHeader>
          <Input
            ref={inputRef}
            aria-label="笔记标题"
            className="h-11 rounded-control px-3 pl-3 text-[16px]"
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                saveRename();
              }
            }}
          />
          <div className="mt-4 flex gap-2">
            <Button
              className="h-11 flex-1 rounded-control"
              variant="ghost"
              onClick={() => setMode("actions")}
            >
              返回
            </Button>
            <Button className="h-11 flex-1 rounded-control" variant="primary" onClick={saveRename}>
              保存
            </Button>
          </div>
        </>
      ) : (
        <>
          <SheetHeader>
            <SheetTitle className="truncate">{normalizeNoteTitle(note.title)}</SheetTitle>
            <SheetDescription className="sr-only">笔记操作</SheetDescription>
          </SheetHeader>
          <div className="space-y-0.5">
            <SheetRow onClick={() => setMode("rename")}>
              <Pencil />
              <span>重命名</span>
            </SheetRow>
            <SheetRow onClick={() => closeThen(() => onMove(note))}>
              <FolderInput />
              <span>移动</span>
            </SheetRow>
            <SheetRow onClick={() => closeThen(() => onSelect(note))}>
              <Rows3 />
              <span>选择</span>
            </SheetRow>
            {onReveal ? (
              <SheetRow onClick={() => closeThen(() => onReveal(note))}>
                <LocateFixed />
                <span>在目录中定位</span>
              </SheetRow>
            ) : null}
          </div>
          <SheetSeparator />
          <SheetRow
            className="text-destructive-foreground hover:bg-destructive [&>svg]:text-destructive-foreground"
            onClick={() => closeThen(() => onDelete(note))}
          >
            <Trash2 />
            <span>移入回收站</span>
          </SheetRow>
        </>
      )}
    </>
  );
}
