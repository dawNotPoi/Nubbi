import MobileIconSlot from "@/components/layout/mobile/MobileIconSlot";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetGroup,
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
 * 新建面板只提供笔记与会议入口，打开会议表单前先收起面板。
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
      <SheetContent>
        <SheetHeader>
          <SheetTitle>新建</SheetTitle>
          <SheetDescription className="sr-only">新建笔记或创建会议</SheetDescription>
        </SheetHeader>
        <SheetGroup>
          <SheetRow disabled={!canCreateNote} onClick={onCreateNote}>
            <MobileIconSlot>
              <FilePenLine />
            </MobileIconSlot>
            新建笔记
          </SheetRow>
          <SheetRow
            onClick={() => {
              onOpenChange(false);
              onCreateMeeting();
            }}
          >
            <MobileIconSlot>
              <Video />
            </MobileIconSlot>
            创建会议
          </SheetRow>
        </SheetGroup>
      </SheetContent>
    </Sheet>
  );
}
