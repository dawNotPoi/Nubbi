import WorkspacePageToolbar from "@/components/layout/workspace/WorkspacePageToolbar";
import WorkspaceSearchInput from "@/components/layout/workspace/WorkspaceSearchInput";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import TransferPanel from "@/components/upload/TransferPanel";
import { Check, ChevronDown, RefreshCw } from "lucide-react";
import type { ReactElement } from "react";
import type { FileFilters, FileNavigation } from "../../hooks/useFileDirectory";
import type { FileDrag } from "../../hooks/useFileDrag";
import { CATEGORY_OPTIONS } from "../../model/file";
import FileBreadcrumbs from "./FileBreadcrumbs";
import "./style.css";

interface FileToolbarProps {
  navigation: FileNavigation;
  filters: Pick<FileFilters, "search" | "category" | "setSearch" | "setCategory">;
  dropZone: FileDrag["dropZone"];
  dropTargetId: FileDrag["dropTargetId"];
  refreshing: boolean;
  onRefresh: () => void;
  uploadOpen: boolean;
  onUploadOpenChange: (open: boolean) => void;
  onUpload: () => void;
}

/**
 * @param props 当前目录、搜索筛选状态和文件选择器。
 * @returns 文件页工具栏与传输入口。
 */
export default function FileToolbar({
  navigation,
  filters,
  dropZone,
  dropTargetId,
  refreshing,
  onRefresh,
  uploadOpen,
  onUploadOpenChange,
  onUpload,
}: FileToolbarProps): ReactElement {
  const { category, search, setCategory, setSearch } = filters;
  return (
    <WorkspacePageToolbar
      className="fileToolbar"
      left={
        <FileBreadcrumbs
          breadcrumbs={navigation.breadcrumbs}
          navigateBreadcrumb={navigation.navigateBreadcrumb}
          dropTargetId={dropTargetId}
          dropZone={dropZone}
        />
      }
      right={
        <>
          <WorkspaceSearchInput
            value={search}
            ariaLabel="搜索当前目录"
            onChange={setSearch}
            placeholder="搜索当前目录"
          />
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="toolbar"
                  aria-label="筛选文件类型"
                  data-filtered={category !== "all"}
                />
              }
            >
              {CATEGORY_OPTIONS.find((item) => item.value === category)?.label}
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent aria-label="筛选文件类型">
              {CATEGORY_OPTIONS.map(({ label, value }) => (
                <DropdownMenuItem key={value} onClick={() => setCategory(value)}>
                  <span className="typeCheck">{category === value && <Check />}</span>
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <span className="toolbarDivider" />
          <TransferPanel open={uploadOpen} setOpen={onUploadOpenChange} onUpload={onUpload} />
          <Button
            variant="ghost"
            size="icon"
            title="刷新文件列表"
            aria-label="刷新文件列表"
            disabled={refreshing}
            onClick={onRefresh}
          >
            <RefreshCw className={refreshing ? "animate-spin" : undefined} />
          </Button>
        </>
      }
    />
  );
}
