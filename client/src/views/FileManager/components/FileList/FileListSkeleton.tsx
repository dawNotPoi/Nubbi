import type { ReactElement } from "react";

const rows = Array.from({ length: 7 }, (_, index) => index);

/**
 * @returns 与真实列表等高、等列宽的加载占位。
 */
export function FileListSkeleton(): ReactElement {
  return (
    <ul aria-label="正在加载文件" className="fileRows">
      {rows.map((row) => (
        <li className="fileColumns entryRow" key={row}>
          <span />
          <span className="h-3 w-2/3 animate-pulse rounded-compact bg-skeleton" />
          <span className="h-3 w-1/2 animate-pulse rounded-compact bg-skeleton" />
          <span className="h-3 w-1/2 animate-pulse rounded-compact bg-skeleton" />
          <span />
        </li>
      ))}
    </ul>
  );
}
