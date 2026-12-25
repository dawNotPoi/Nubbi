import { routes } from "@/utils/routes";
import { Upload } from "lucide-react";
import type { ReactElement } from "react";
import type { HomeController } from "../../hooks/useHomeController";
import type { HomeDropZone } from "../../hooks/useHomeFileUpload";
import HomeDropOverlay from "../HomeDropOverlay";
import HomeEmptyTile from "../HomeEmptyTile";
import HomeRefreshAlert from "../HomeRefreshAlert";
import HomeSectionHeader from "../HomeSectionHeader";
import FileRow from "./FileRow";

interface RecentFilesProps extends Pick<HomeController, "files"> {
  dropZone: HomeDropZone;
}

function FileListSkeleton(): ReactElement {
  return (
    <div role="status" className="divide-y divide-border-row motion-safe:animate-pulse">
      <span className="sr-only">正在加载最近文件…</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} aria-hidden="true" className="flex h-12 items-center gap-3 px-3.5">
          <span className="size-[30px] shrink-0 rounded-control bg-skeleton" />
          <span className="h-3.5 w-2/5 rounded-compact bg-skeleton" />
          <span className="ml-auto h-3 w-16 rounded-compact bg-skeleton" />
        </div>
      ))}
    </div>
  );
}

/**
 * 整张卡片与空态都能接收文件拖放，并在双栏布局下与左侧会议卡片保持等高对齐。
 * @param props 最近文件状态与文件投放事件。
 * @returns 带投放反馈与独立重试入口的最近文件分区。
 */
export default function RecentFiles({ files, dropZone }: RecentFilesProps): ReactElement {
  const { items, loading, retry, retrying } = files;
  const panel = loading || items.length > 0;
  return (
    <section aria-labelledby="recent-files-title" className="flex min-w-0 flex-col">
      <HomeSectionHeader
        id="recent-files-title"
        title="最近文件"
        href={items.length ? routes.file : undefined}
      />
      <div className="relative flex flex-1 flex-col" {...dropZone.dragProps}>
        {panel ? (
          <div className="flex flex-1 flex-col overflow-hidden rounded-panel border border-border-button bg-surface shadow-[var(--shadow-card)]">
            {loading ? (
              <FileListSkeleton />
            ) : (
              <div className="-mb-px divide-y divide-border-row border-b border-border-row">
                <HomeRefreshAlert title="最近文件" retry={retry} retrying={retrying} />
                {items.map((file) => (
                  <FileRow key={file._id} file={file} />
                ))}
              </div>
            )}
          </div>
        ) : (
          <HomeEmptyTile
            icon={Upload}
            title="最近文件"
            emptyText="暂无最近文件"
            description="把文件拖到这里即可上传。"
            retry={retry}
            retrying={retrying}
            className="flex-1"
            centered
          />
        )}
        {dropZone.isDraggingOver && <HomeDropOverlay />}
      </div>
    </section>
  );
}
