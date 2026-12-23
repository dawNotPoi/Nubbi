import type { FileListData } from "@shared/contracts/file";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactElement } from "react";

/**
 * @param props 服务端分页结果、请求状态和翻页动作。
 * @returns 多页目录的上一页和下一页操作。
 */
export default function FilePagination({
  data,
  pending,
  onChange,
}: {
  data: FileListData;
  pending: boolean;
  onChange: (offset: number) => void;
}): ReactElement | null {
  const { limit, offset, total, hasMore } = data;
  const page = Math.floor(offset / limit) + 1;
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages === 1 && !offset) return null;
  return (
    <div className="filePagination">
      <Button
        aria-label="上一页"
        size="icon-xs"
        variant="ghost"
        disabled={pending || !offset}
        onClick={() => onChange(Math.max(0, offset - limit))}
      >
        <ChevronLeft />
      </Button>
      <span>
        {page} / {pages}
      </span>
      <Button
        aria-label="下一页"
        size="icon-xs"
        variant="ghost"
        disabled={pending || !hasMore}
        onClick={() => onChange(offset + limit)}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}
