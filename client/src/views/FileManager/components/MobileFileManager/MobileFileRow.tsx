import { useDraftValue } from "@/hooks/useDraftValue";
import type { FileListItem } from "@shared/contracts/file";
import { Input } from "@/components/ui/input";
import { getFileMobileMeta } from "../../model/file";
import { useLongPress } from "@/hooks/useLongPress";
import { Check, FileText, Folder, MoreHorizontal } from "lucide-react";
import { type ReactElement, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { MobileFileActionsSheet } from "./MobileFileActionsSheet";

type MobileFileRowProps = {
  editing: boolean;
  item: FileListItem;
  selecting: boolean;
  selected: boolean;
  onCancelRename: () => void;
  onDelete: (item: FileListItem) => void;
  onDownload: (item: FileListItem) => void;
  onEnterSelection: (item: FileListItem) => void;
  onMove: (item: FileListItem) => void;
  onOpen: (item: FileListItem) => void;
  onRename: (item: FileListItem, name: string) => Promise<boolean>;
  onShare: (item: FileListItem) => void;
  onToggleSelection: (item: FileListItem, selected: boolean) => void;
};

/**
 * @param props 文件行数据和移动端操作。
 * @returns 可长按选择或点按打开的文件行。
 */
export function MobileFileRow({
  editing,
  item,
  onCancelRename,
  onDelete,
  onDownload,
  onEnterSelection,
  onMove,
  onOpen,
  onRename,
  onShare,
  onToggleSelection,
  selected,
  selecting,
}: MobileFileRowProps): ReactElement {
  const [actionsOpen, setActionsOpen] = useState(false);
  const [draftName, setDraftName] = useDraftValue(item.name);
  const inputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const renameFinished = useRef(false);
  const { consumeTriggered, longPressProps } = useLongPress<HTMLButtonElement>(
    () => onEnterSelection(item),
    { disabled: selecting || editing },
  );

  useEffect(() => {
    if (!editing) return;
    renameFinished.current = false;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [editing]);

  /**
   * 长按选择后不再触发打开动作。
   * @returns 无返回值。
   */
  const handleOpen = (): void => {
    if (consumeTriggered()) return;
    if (selecting) {
      onToggleSelection(item, !selected);
      return;
    }
    onOpen(item);
  };

  /**
   * 回车与失焦可能连续到达，只提交一次。空名称还原原值，冲突时允许继续修改。
   * @returns 结束本次重命名的处理。
   */
  const finishRename = async (): Promise<void> => {
    if (renameFinished.current) return;
    renameFinished.current = true;
    const nextName = draftName.trim();
    if (!nextName || nextName === item.name) {
      setDraftName(item.name);
      onCancelRename();
      return;
    }
    setSaving(true);
    try {
      if (await onRename(item, nextName)) onCancelRename();
      else renameFinished.current = false;
    } finally {
      setSaving(false);
    }
  };

  const LeadingIcon = item.kind === "folder" ? Folder : FileText;
  const iconTone =
    item.kind === "folder"
      ? "bg-[var(--entity-folder-soft)] text-[var(--entity-folder)]"
      : "bg-[var(--entity-file-soft)] text-[var(--entity-file)]";

  return (
    <>
      <li
        className={clsx(
          "row-feedback grid min-h-[68px] grid-cols-[44px_minmax(0,1fr)_44px] items-center border-b border-border-row transition-colors",
          selecting && selected && "bg-bg-selected",
        )}
      >
        <div className="grid h-full min-h-11 place-items-center">
          {selecting ? (
            <button
              aria-label={`${selected ? "取消选择" : "选择"}：${item.name}`}
              aria-pressed={selected}
              className="tool-feedback grid size-11 place-items-center rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              onClick={() => onToggleSelection(item, !selected)}
              type="button"
            >
              <span
                className={clsx(
                  "grid size-[22px] place-items-center rounded-full border",
                  selected
                    ? "border-brand bg-brand text-primary-foreground"
                    : "border-border-button-hover bg-surface",
                )}
              >
                {selected ? <Check className="size-[14px]" strokeWidth={2.5} /> : null}
              </span>
            </button>
          ) : (
            <span className={clsx("grid size-8 place-items-center rounded-control", iconTone)}>
              <LeadingIcon className="size-[19px]" strokeWidth={1.9} />
            </span>
          )}
        </div>

        {editing ? (
          <div className="min-w-0 py-2 pr-2">
            <Input
              ref={inputRef}
              aria-label="重命名"
              className="h-11 rounded-control px-3 text-[16px]"
              value={draftName}
              readOnly={saving}
              onBlur={() => void finishRename()}
              onChange={(event) => setDraftName(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || saving) return;
                if (event.key === "Enter") {
                  event.preventDefault();
                  void finishRename();
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  renameFinished.current = true;
                  setDraftName(item.name);
                  onCancelRename();
                }
              }}
            />
          </div>
        ) : (
          <button
            {...longPressProps}
            aria-pressed={selecting ? selected : undefined}
            className="min-h-11 min-w-0 select-none py-2.5 pr-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
            onClick={handleOpen}
            type="button"
          >
            <div className="truncate text-[15px] font-medium leading-5 text-text-primary">
              {item.name}
            </div>
            <div className="mt-1 truncate text-[12px] leading-4 text-text-muted">
              {getFileMobileMeta(item)}
            </div>
          </button>
        )}

        <div className="grid h-full min-h-11 place-items-center">
          {!selecting && !editing ? (
            <button
              aria-label={`更多操作：${item.name}`}
              className="grid size-11 place-items-center rounded-control text-text-subtle transition-colors tool-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              onClick={() => setActionsOpen(true)}
              type="button"
            >
              <MoreHorizontal className="size-[19px]" />
            </button>
          ) : null}
        </div>
      </li>

      <MobileFileActionsSheet
        item={item}
        open={actionsOpen}
        onDelete={onDelete}
        onDownload={onDownload}
        onMove={onMove}
        onOpenChange={setActionsOpen}
        onRename={onRename}
        onSelect={onEnterSelection}
        onShare={onShare}
      />
    </>
  );
}
