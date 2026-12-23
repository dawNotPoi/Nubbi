import { FolderInput, Trash2, X } from "lucide-react";
import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import type { FileListItem } from "@shared/contracts/file";
import type { RunFileAction } from "../../types";

/**
 * 有选择时浮动在内容区域，不占用表头和分页的空间。
 * @param props 选择快照及批量动作。
 * @returns 可撤销选择的批量操作栏。
 */
export default function FileBatchBar({
  selected,
  run,
  clear,
}: {
  selected: FileListItem[];
  run: RunFileAction;
  clear: () => void;
}): ReactElement {
  return (
    <div role="group" className="batchBar" aria-label="已选项目操作">
      <span aria-live="polite">
        已选 <strong>{selected.length}</strong> 项
      </span>
      <span className="batchRule" />
      <Button
        variant="ghost"
        size="toolbar"
        icon={<FolderInput />}
        onClick={() => run("move", selected)}
      >
        移动到
      </Button>
      <Button
        className="removeAction"
        variant="ghost"
        size="toolbar"
        icon={<Trash2 />}
        onClick={() => run("remove", selected)}
      >
        删除
      </Button>
      <span className="batchRule" />
      <Button variant="ghost" size="icon-sm" title="取消选择" aria-label="取消选择" onClick={clear}>
        <X />
      </Button>
    </div>
  );
}
