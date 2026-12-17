import type { ReactElement } from "react";

/**
 * @returns 等待笔记和草稿就绪时与文档对齐的占位。
 */
export default function NoteSkeleton(): ReactElement {
  return (
    <div className="min-w-0 animate-pulse">
      <main className="note-document">
        <div className="note-document__column">
          <div className="h-9 w-2/3 rounded-panel bg-bg-hover md:h-11" />
          <div className="mt-8 space-y-4">
            <div className="h-4 w-full rounded-compact bg-bg-hover" />
            <div className="h-4 w-[92%] rounded-compact bg-bg-hover" />
            <div className="h-4 w-[96%] rounded-compact bg-bg-hover" />
            <div className="h-4 w-[78%] rounded-compact bg-bg-hover" />
            <div className="h-4 w-[88%] rounded-compact bg-bg-hover" />
          </div>
        </div>
      </main>
    </div>
  );
}
