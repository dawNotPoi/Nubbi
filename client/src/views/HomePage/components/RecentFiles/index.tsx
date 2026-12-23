import { Button } from "@/components/ui/button";
import { routes } from "@/utils/routes";
import clsx from "clsx";
import type { ReactElement } from "react";
import { useRecentFiles } from "../../hooks/useRecentFiles";
import FileStorageBar from "../FileStorageBar";
import HomeSectionHeader from "../HomeSectionHeader";
import FileRow from "./FileRow";

/**
 * @returns 首次加载时与三条文件行等高的占位内容。
 */
function FileListSkeleton(): ReactElement {
  return (
    <div role="status" className="divide-y divide-border-row motion-safe:animate-pulse">
      <span className="sr-only">正在加载最近文件…</span>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} aria-hidden="true" className="flex items-center gap-3 px-4 py-2.5">
          <span className="size-8 shrink-0 rounded-control bg-skeleton" />
          <span className="h-3.5 w-2/5 rounded-compact bg-skeleton" />
          <span className="ml-auto h-3 w-16 rounded-compact bg-skeleton" />
        </div>
      ))}
    </div>
  );
}

/**
 * 最近文件与空间摘要独立呈现，刷新失败时保留上次成功的内容。
 * @returns 桌面首页的最近文件分区。
 */
export default function RecentFiles(): ReactElement {
  const { data, isPending, isError, isFetching, refetch } = useRecentFiles();
  return (
    <section aria-labelledby="recent-files-title" className="min-w-0">
      <HomeSectionHeader id="recent-files-title" title="最近文件" href={routes.file} />
      <div className="overflow-hidden rounded-panel border border-border-button bg-surface">
        {isError && (
          <div
            role="status"
            className={clsx(
              "flex items-center gap-3 px-4 py-2 text-sm text-text-muted",
              data ? "justify-between border-b border-border-row" : "min-h-[180px] justify-center",
            )}
          >
            <span>{data ? "刷新失败，仍显示上次内容" : "最近文件加载失败"}</span>
            <Button variant="ghost" loading={isFetching} onClick={() => void refetch()}>
              重试
            </Button>
          </div>
        )}
        {isPending && <FileListSkeleton />}
        {data && (
          data.items.length ? (
            <div className="divide-y divide-border-row">
              {data.items.slice(0, 5).map((file) => (
                <FileRow key={file._id} file={file} />
              ))}
            </div>
          ) : (
            <div role="status" className="grid min-h-[180px] place-items-center text-sm text-text-muted">
              暂无文件
            </div>
          )
        )}
        <FileStorageBar />
      </div>
    </section>
  );
}
