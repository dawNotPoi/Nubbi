import type { FileListItem } from "@shared/contracts/file";
import { Button } from "@/components/ui/button";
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
import { Download, FolderInput, Link2, Pencil, Rows3, Trash2 } from "lucide-react";
import { type ReactElement, useEffect, useRef, useState } from "react";

type MobileFileActionsSheetProps = {
  item: FileListItem;
  open: boolean;
  onDelete: (item: FileListItem) => void;
  onDownload: (item: FileListItem) => void;
  onMove: (item: FileListItem) => void;
  onOpenChange: (open: boolean) => void;
  onRename: (item: FileListItem, name: string) => Promise<boolean>;
  onSelect: (item: FileListItem) => void;
  onShare: (item: FileListItem) => void;
};

/**
 * @param props 面板数据及操作回调。
 * @returns 随面板挂载的操作表单。
 */
export function MobileFileActionsSheet(props: MobileFileActionsSheetProps): ReactElement {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent showClose>
        <FileActionsForm key={JSON.stringify([props.item._id, props.item.name])} {...props} />
      </SheetContent>
    </Sheet>
  );
}

/**
 * @param props 当前面板的数据与操作。
 * @returns 本次打开期间的表单内容。
 */
function FileActionsForm({
  item,
  onDelete,
  onDownload,
  onMove,
  onOpenChange,
  onRename,
  onSelect,
  onShare,
}: MobileFileActionsSheetProps): ReactElement {
  const [mode, setMode] = useState<"actions" | "rename">("actions");
  const [name, setName] = useState(item.name);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode !== "rename") return;
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, [mode]);

  /**
   * @param action 收起操作面板后要执行的动作。
   * @returns 无返回值。
   */
  const closeThen = (action: () => void): void => {
    onOpenChange(false);
    action();
  };

  /**
   * 仅在改名成功后退出编辑状态，避免重复提交同一名称。
   * @returns 重命名处理结束。
   */
  const saveRename = async (): Promise<void> => {
    if (saving) return;
    const nextName = name.trim();
    if (!nextName || nextName === item.name) {
      onOpenChange(false);
      return;
    }
    setSaving(true);
    try {
      if (await onRename(item, nextName)) onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {mode === "rename" ? (
        <>
          <SheetHeader>
            <SheetTitle>重命名</SheetTitle>
            <SheetDescription>
              {item.kind === "folder" ? "修改文件夹名称" : "修改文件名称"}
            </SheetDescription>
          </SheetHeader>
          <Input
            ref={inputRef}
            aria-label="名称"
            readOnly={saving}
            className="h-11 rounded-control px-3 pl-3 text-[16px]"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                void saveRename();
              }
            }}
          />
          <div className="mt-4 flex gap-2">
            <Button
              className="h-11 flex-1 rounded-control"
              variant="ghost"
              disabled={saving}
              onClick={() => setMode("actions")}
            >
              返回
            </Button>
            <Button
              className="h-11 flex-1 rounded-control"
              variant="primary"
              loading={saving}
              onClick={() => void saveRename()}
            >
              保存
            </Button>
          </div>
        </>
      ) : (
        <>
          <SheetHeader>
            <SheetTitle className="truncate">{item.name}</SheetTitle>
            <SheetDescription>
              {item.kind === "folder" ? "文件夹操作" : "文件操作"}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-0.5">
            <SheetRow onClick={() => setMode("rename")}>
              <Pencil />
              <span>重命名</span>
            </SheetRow>
            <SheetRow onClick={() => closeThen(() => onMove(item))}>
              <FolderInput />
              <span>移动</span>
            </SheetRow>
            <SheetRow onClick={() => closeThen(() => onSelect(item))}>
              <Rows3 />
              <span>选择</span>
            </SheetRow>
            {item.kind === "file" ? (
              <>
                <SheetRow onClick={() => closeThen(() => onDownload(item))}>
                  <Download />
                  <span>下载</span>
                </SheetRow>
                <SheetRow onClick={() => closeThen(() => onShare(item))}>
                  <Link2 />
                  <span>复制分享链接</span>
                </SheetRow>
              </>
            ) : null}
          </div>
          <SheetSeparator />
          <SheetRow
            className="text-destructive-foreground hover:bg-destructive [&>svg]:text-destructive-foreground"
            onClick={() => closeThen(() => onDelete(item))}
          >
            <Trash2 />
            <span>删除</span>
          </SheetRow>
        </>
      )}
    </>
  );
}
