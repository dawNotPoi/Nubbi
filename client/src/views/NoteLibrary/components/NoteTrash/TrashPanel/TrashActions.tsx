import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Trash2, Undo2 } from "lucide-react";
import type { ReactElement } from "react";

type TrashActionsProps = {
  busy: boolean;
  label: string;
  blocked?: boolean;
  onRestore?: () => void;
  onPurge: () => void;
};

/**
 * 单行与批量操作都直接提供图标。随父级恢复的子笔记只有永久删除。
 * @param props 操作范围、恢复约束和确认回调。
 * @returns 一组带有独立名称和提示的图标按钮。
 */
export function TrashActions({
  busy,
  label,
  blocked,
  onRestore,
  onPurge,
}: TrashActionsProps): ReactElement {
  return (
    <>
      {onRestore && (
        <Tooltip content={blocked ? "请先恢复父笔记" : "恢复到原位置"}>
          <Button
            aria-label={"恢复" + label}
            className="note-trash__restore"
            variant="ghost"
            size="icon-compact"
            pressable
            disabled={busy || blocked}
            onClick={onRestore}
          >
            <Undo2 aria-hidden="true" />
          </Button>
        </Tooltip>
      )}
      <Tooltip content="永久删除">
        <Button
          aria-label={"永久删除" + label}
          className="note-trash__purge"
          variant="ghost"
          size="icon-compact"
          pressable
          disabled={busy}
          onClick={onPurge}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </Tooltip>
    </>
  );
}
