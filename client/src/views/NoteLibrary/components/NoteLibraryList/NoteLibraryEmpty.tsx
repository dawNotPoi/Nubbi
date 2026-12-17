import { Button } from "@/components/ui/button";
import { CircleAlert, NotebookPen, Plus, Search } from "lucide-react";
import type { ReactElement } from "react";
import { NoteLibrarySkeleton } from "./NoteLibrarySkeleton";

interface EmptyProps {
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onClear?: () => void;
  canCreate: boolean;
  creating: boolean;
  onCreate: () => void;
}

/**
 * 区分尚未加载、请求失败、筛选无结果与空目录。
 * @param props 加载状态、搜索重置和新建入口。
 * @returns 没有可显示的笔记时，用户当前可以执行的操作。
 */
export function NoteLibraryEmpty({
  loading,
  failed,
  onRetry,
  onClear,
  canCreate,
  creating,
  onCreate,
}: EmptyProps): ReactElement {
  if (loading) return <NoteLibrarySkeleton />;

  if (failed) {
    return (
      <div className="note-library__empty" role="alert">
        <CircleAlert aria-hidden="true" />
        <strong>未能加载笔记</strong>
        <Button variant="outline" size="sm" onClick={onRetry}>
          重试
        </Button>
      </div>
    );
  }

  if (onClear) {
    return (
      <div className="note-library__empty" role="status">
        <Search aria-hidden="true" />
        <strong>没有匹配的笔记</strong>
        <Button size="sm" variant="outline" onClick={onClear}>
          清除搜索与筛选
        </Button>
      </div>
    );
  }

  return (
    <div className="note-library__empty" role="status">
      <NotebookPen aria-hidden="true" />
      <strong>还没有笔记</strong>
      <Button
        size="sm"
        variant="outline"
        icon={<Plus aria-hidden="true" />}
        disabled={!canCreate}
        loading={creating}
        onClick={onCreate}
      >
        新建笔记
      </Button>
    </div>
  );
}
