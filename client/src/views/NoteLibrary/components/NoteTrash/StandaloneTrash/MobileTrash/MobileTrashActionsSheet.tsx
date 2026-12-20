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
import { ListChecks, RotateCcw, Trash2 } from "lucide-react";
import { useState, type ReactElement } from "react";
import type { TrashNoteRow } from "../../model/trash";

interface MobileTrashActionsSheetProps {
  row: TrashNoteRow | undefined;
  busy: boolean;
  onClose: () => void;
  onSelect: (row: TrashNoteRow) => void;
  onRestore: (row: TrashNoteRow) => void;
  onPurge: (row: TrashNoteRow) => void;
}

/**
 * 关闭抽屉后再移交焦点给确认框。父级约束取自完整回收站，与当前筛选无关。
 * @param props 当前行、请求状态及由控制器执行的操作。
 * @returns 所有回收站行共用的操作抽屉。
 */
export default function MobileTrashActionsSheet({
  row,
  busy,
  onClose,
  onSelect,
  onRestore,
  onPurge,
}: MobileTrashActionsSheetProps): ReactElement {
  // 保留原行直到退出动画结束，焦点恢复后再切换模式或打开独立确认框。
  const [closing, setClosing] = useState<"dismiss" | "restore" | "select" | "purge" | null>(null);
  return (
    <Sheet
      open={Boolean(row) && !closing}
      onOpenChange={(next) => {
        if (!next) setClosing("dismiss");
      }}
      onOpenChangeComplete={(open) => {
        if (open) return;
        setClosing(null);
        onClose();
        if (!row || busy) return;
        if (closing === "restore") onRestore(row);
        if (closing === "select") onSelect(row);
        if (closing === "purge") onPurge(row);
      }}
    >
      <SheetContent showClose>
        {row && (
          <>
            <SheetHeader>
              <SheetTitle className="truncate">{normalizeNoteTitle(row.note.title)}</SheetTitle>
              <SheetDescription>
                {row.parentInTrash
                  ? "父笔记仍在回收站，请先恢复父笔记或一并选择。"
                  : "恢复后保留原有层级。"}
              </SheetDescription>
            </SheetHeader>
            <SheetRow disabled={busy || row.parentInTrash} onClick={() => setClosing("restore")}>
              <RotateCcw aria-hidden="true" />
              恢复
            </SheetRow>
            <SheetRow disabled={busy} onClick={() => setClosing("select")}>
              <ListChecks aria-hidden="true" />
              多选
            </SheetRow>
            <SheetSeparator />
            <SheetRow
              disabled={busy}
              className="text-destructive-foreground hover:bg-destructive [&>svg]:text-destructive-foreground"
              onClick={() => setClosing("purge")}
            >
              <Trash2 aria-hidden="true" />
              永久删除
            </SheetRow>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
