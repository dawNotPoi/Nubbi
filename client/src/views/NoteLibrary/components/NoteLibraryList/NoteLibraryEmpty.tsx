import { Button } from "@/components/ui/button";
import { CircleAlert, NotebookPen, Search } from "lucide-react";
import type { ReactElement } from "react";
import { NoteLibrarySkeleton } from "./NoteLibrarySkeleton";

interface EmptyProps {
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onClear?: () => void;
}

/**
 * 区分尚未加载、请求失败、筛选无结果与空目录。
 * @param props 加载状态、失败重试与清除筛选入口。
 * @returns 目录加载占位、恢复操作或新建提示。
 */
export function NoteLibraryEmpty({
  loading,
  failed,
  onRetry,
  onClear,
}: EmptyProps): ReactElement {
  if (loading) return <NoteLibrarySkeleton />;

  if (failed) {
    return (
      <div className="workspace-page__empty" role="alert">
        <CircleAlert aria-hidden="true" />
        <p>笔记加载失败</p>
        <Button variant="outline" onClick={onRetry}>
          重试
        </Button>
      </div>
    );
  }

  if (onClear) {
    return (
      <div className="workspace-page__empty" role="status">
        <Search aria-hidden="true" />
        <p>未找到匹配结果</p>
        <Button variant="outline" onClick={onClear}>
          清除搜索与筛选
        </Button>
      </div>
    );
  }

  return (
    <div className="workspace-page__empty" role="status">
      <NotebookPen aria-hidden="true" />
      <p>暂无笔记</p>
      <span className="workspace-page__empty-hint">点击右上角「新建笔记」开始记录</span>
    </div>
  );
}
