import type { FileListItem } from "@shared/contracts/file";
import { toast } from "@/components/ui/toast";
import { readDroppedFiles } from "@/lib/file/dropFiles";
import { useState, type DragEvent, type HTMLAttributes } from "react";

interface FileDragOptions {
  parentId?: string;
  moveItems: (targets: FileListItem[], folderId: string | null) => Promise<boolean>;
  uploadTo: (files: File[], folderId: string | null, folderName: string) => void;
}

/** 文件夹行与空白区域共用的拖放接收事件。 */
export type DropBindings = Pick<
  HTMLAttributes<HTMLElement>,
  "onDragOver" | "onDragLeave" | "onDrop"
>;

/** 同一次拖动的来源、悬停目标和事件绑定。 */
export interface FileDrag {
  draggingItems: FileListItem[] | null;
  dropTargetId: string | null | undefined;
  startItemDrag: (event: DragEvent<HTMLElement>, items: FileListItem[]) => void;
  endItemDrag: () => void;
  dropZone: (id: string | null, name: string) => DropBindings;
}

/**
 * 文件夹行、面包屑和列表空白处共用同一拖放规则。
 * @param options 当前目录与真实上传、移动动作。
 * @returns 拖放状态、拖拽生命周期与目标事件。
 */
export function useFileDrag({ parentId, moveItems, uploadTo }: FileDragOptions): FileDrag {
  const [draggingItems, setDraggingItems] = useState<FileListItem[] | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>();

  /** 内部拖动只携带标记，实际要移动的项目始终取自当前页面。 */
  const startItemDrag = (event: DragEvent<HTMLElement>, items: FileListItem[]): void => {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("application/x-nubbi-files", "move");
    setDraggingItems(items);
  };

  /** 放到页面外或按 Esc 终止也要清理高亮。 */
  const endItemDrag = (): void => {
    setDraggingItems(null);
    setDropTargetId(undefined);
  };

  /** 只在有效目标上允许落点，文件夹目标优先于外层列表。 */
  const dropZone = (id: string | null, name: string): DropBindings => {
    const invalid =
      draggingItems && (id === (parentId ?? null) || draggingItems.some((item) => item._id === id));
    return {
      /** 只高亮可接收当前拖动内容的目录。 */
      onDragOver(event) {
        if (!draggingItems && !event.dataTransfer.types.includes("Files")) return;
        event.stopPropagation();
        event.preventDefault();
        event.dataTransfer.dropEffect = invalid ? "none" : draggingItems ? "move" : "copy";
        setDropTargetId(invalid ? undefined : id);
      },
      /** 指针在同一行的子元素间移动时保持高亮。 */
      onDragLeave(event) {
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        )
          return;
        setDropTargetId((current) => (current === id ? undefined : current));
      },
      /** 内部移动和外部普通文件上传分开处理，避免父层重复提交。 */
      onDrop(event) {
        if (!draggingItems && !event.dataTransfer.types.includes("Files")) return;
        event.stopPropagation();
        event.preventDefault();
        endItemDrag();
        if (invalid) return;
        if (draggingItems) {
          void moveItems(draggingItems, id);
          return;
        }
        const { files, skippedFolders } = readDroppedFiles(event.dataTransfer);
        if (skippedFolders) toast.info("已跳过文件夹，请选择普通文件");
        if (files.length) uploadTo(files, id, name);
      },
    };
  };

  return { draggingItems, dropTargetId, startItemDrag, endItemDrag, dropZone };
}
