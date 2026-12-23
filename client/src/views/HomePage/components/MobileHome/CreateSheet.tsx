import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetRow,
  SheetTitle,
} from "@/components/ui/sheet";
import { FilePenLine, Video } from "lucide-react";
import type { ReactElement } from "react";

interface CreateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canCreateNote: boolean;
  onCreateNote: () => void;
  onCreateMeeting: () => void;
}

/**
 * 手机首页只提供笔记与会议入口，打开会议表单前先收起面板。
 * @param props 面板状态、可用性与创建回调。
 * @returns 新建动作面板。
 */
export default function CreateSheet({
  open,
  onOpenChange,
  canCreateNote,
  onCreateNote,
  onCreateMeeting,
}: CreateSheetProps): ReactElement {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent showClose>
        <SheetHeader>
          <SheetTitle>新建</SheetTitle>
          <SheetDescription className="sr-only">新建笔记或创建会议</SheetDescription>
        </SheetHeader>
        <div className="space-y-1">
          <SheetRow disabled={!canCreateNote} onClick={onCreateNote}>
            <span className="grid size-8 shrink-0 place-items-center rounded-control bg-[var(--entity-note-soft)] text-[var(--entity-note)]">
              <FilePenLine aria-hidden="true" className="size-5" />
            </span>
            新建笔记
          </SheetRow>
          <SheetRow
            onClick={() => {
              onOpenChange(false);
              onCreateMeeting();
            }}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-control bg-[var(--entity-meeting-soft)] text-[var(--entity-meeting)]">
              <Video aria-hidden="true" className="size-5" />
            </span>
            创建会议
          </SheetRow>
        </div>
      </SheetContent>
    </Sheet>
  );
}
