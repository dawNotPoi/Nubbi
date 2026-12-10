import type { FileBreadcrumb, FileCategory } from "@/api/file";
import {
  WorkspacePageToolbar,
  WorkspaceSearchInput,
} from "@/components/layout/workspace-page";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { FileSortMode } from "../model/file";
import {
  CATEGORY_OPTIONS,
  SORT_OPTIONS,
} from "../model/file";
import { ArrowUpDown, Check, ChevronDown, RefreshCw } from "lucide-react";
import type { ReactElement } from "react";
import { FileBreadcrumbs } from "./FileBreadcrumbs";

interface FileToolbarProps {
  activeUploads: number;
  breadcrumbs: FileBreadcrumb[];
  category: FileCategory;
  dragging: boolean;
  refreshing: boolean;
  search: string;
  sortMode: FileSortMode;
  onBreadcrumb: (item: FileBreadcrumb, index: number) => void;
  onCategoryChange: (value: FileCategory) => void;
  onDropFiles: (files: File[], folderId: string | null, folderName: string) => void;
  onDropItems: (item: FileBreadcrumb, index: number) => void;
  onRefresh: () => void;
  onSearchChange: (value: string) => void;
  onSortChange: (value: FileSortMode) => void;
  onTransferOpen: () => void;
}

/**
 * 复用统一工作区工具栏与 outline 搜索框，左侧保留可拖拽目录面包屑，右侧统一共享下拉筛选。
 * @param props 文件列表的目录、筛选、上传计数与刷新回调。
 * @returns 对齐工作区基线的文件工具栏。
 */
export function FileToolbar(props: FileToolbarProps): ReactElement {
  const currentCategoryLabel =
    CATEGORY_OPTIONS.find((item) => item.value === props.category)?.label ?? "全部类型";
  const currentSortLabel =
    SORT_OPTIONS.find((item) => item.value === props.sortMode)?.label ?? "最近修改";

  return (
    <WorkspacePageToolbar
      left={
        <FileBreadcrumbs
          dragging={props.dragging}
          items={props.breadcrumbs}
          onDropFiles={props.onDropFiles}
          onDropItems={props.onDropItems}
          onNavigate={props.onBreadcrumb}
        />
      }
      right={
        <>
          <WorkspaceSearchInput
            ariaLabel="搜索当前目录"
            className="w-full max-w-[210px] sm:w-[210px]"
            onChange={props.onSearchChange}
            placeholder="搜索当前目录"
            value={props.search}
          />
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              render={
                <Button
                  aria-label="排序方式"
                  className="min-[821px]:hidden"
                  data-filtered={props.sortMode !== "updated-desc"}
                  size="toolbar"
                  variant="ghost"
                />
              }
            >
              <ArrowUpDown aria-hidden="true" />
              <span>{currentSortLabel}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" aria-label="排序方式">
              {SORT_OPTIONS.map((option) => (
                <DropdownMenuItem
                  key={option.value}
                  onClick={() => props.onSortChange(option.value)}
                >
                  <span className="inline-flex size-4 items-center justify-center">
                    {props.sortMode === option.value ? <Check aria-hidden="true" className="size-3.5" /> : null}
                  </span>
                  <span>{option.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              render={
                <Button
                  aria-label="筛选文件类型"
                  data-filtered={props.category !== "all"}
                  size="toolbar"
                  variant="ghost"
                />
              }
            >
              <span>{currentCategoryLabel}</span>
              <ChevronDown aria-hidden="true" className="size-3" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" aria-label="文件类型">
              {CATEGORY_OPTIONS.map((option) => (
                <DropdownMenuItem
                  key={option.value}
                  onClick={() => props.onCategoryChange(option.value)}
                >
                  <span className="inline-flex size-4 items-center justify-center">
                    {props.category === option.value ? <Check aria-hidden="true" className="size-3.5" /> : null}
                  </span>
                  <span>{option.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            onClick={props.onTransferOpen}
            size="toolbar"
            variant="ghost"
          >
            <span>传输</span>
            {props.activeUploads > 0 ? (
              <span className="grid min-w-[17px] place-items-center rounded-full bg-[var(--entity-file-soft)] px-1 text-[10px] font-medium text-[var(--entity-file)]">
                {props.activeUploads}
              </span>
            ) : null}
          </Button>
          <Button
            aria-label="刷新文件列表"
            disabled={props.refreshing}
            onClick={props.onRefresh}
            pressable
            size="icon"
            title="刷新文件列表"
            variant="ghost"
          >
            <RefreshCw aria-hidden="true" className={props.refreshing ? "size-4 animate-spin" : "size-4"} />
          </Button>
        </>
      }
    />
  );
}
