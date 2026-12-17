import type { ReactElement } from "react";

/**
 * @returns 与轻目录共用行高、图标位置和辅助信息列的加载占位。
 */
export function NoteLibrarySkeleton(): ReactElement {
  return (
    <div role="status" aria-label="正在加载笔记" className="note-library__rows">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} aria-hidden="true" className="note-library__row motion-safe:animate-pulse">
          <div className="note-library__name">
            <span className="note-library__fold" />
            <span className="size-4 rounded-compact bg-skeleton" />
            <span className="ml-3 h-3 w-2/5 rounded-compact bg-skeleton" />
          </div>
          <div className="note-library__metadata">
            <span className="h-3 w-12 rounded-compact bg-skeleton" />
            <span className="h-3 w-12 rounded-compact bg-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}
