import { WorkspacePageToolbar, WorkspaceSearchInput } from "@/components/layout/workspace-page";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import TransferPanel from "@/components/upload/TransferPanel";
import { Check, ChevronDown, RefreshCw } from "lucide-react";
import type { ReactElement } from "react";
import type { FileManagerController } from "../../hooks/useFileManagerController";
import { CATEGORY_OPTIONS } from "../../model/file";
import FileBreadcrumbs from "./FileBreadcrumbs";
import "./style.css";

/**
 * @param props 当前目录、搜索筛选状态和文件选择器。
 * @returns 文件页工具栏与传输入口。
 */
export default function FileToolbar({ manager, onUpload }: {
  manager: FileManagerController;
  onUpload: () => void;
}): ReactElement {
  const { category, query, statsQuery } = manager;
  return <WorkspacePageToolbar className="fileToolbar" left={<FileBreadcrumbs manager={manager} />} right={<>
    <WorkspaceSearchInput value={manager.search} ariaLabel="搜索当前目录" onChange={manager.setSearch}
      placeholder="搜索当前目录" />
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger render={<Button variant="ghost" size="toolbar" aria-label="筛选文件类型"
        data-filtered={category !== "all"} />}>
        {CATEGORY_OPTIONS.find((item) => item.value === category)?.label}<ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="筛选文件类型">{CATEGORY_OPTIONS.map(({ label, value }) =>
        <DropdownMenuItem key={value} onClick={() => manager.setCategory(value)}>
          <span className="typeCheck">{category === value && <Check />}</span>{label}
        </DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
    <span className="toolbarDivider" />
    <TransferPanel open={manager.uploadOpen} setOpen={manager.setUploadOpen} onUpload={onUpload} />
    <Button variant="ghost" size="icon" title="刷新文件列表" aria-label="刷新文件列表"
      disabled={query.isFetching} onClick={() => {
        manager.clearSelection();
        void query.refetch();
        void statsQuery.refetch();
      }}>
      <RefreshCw className={query.isFetching ? "animate-spin" : undefined} />
    </Button>
  </>} />;
}
