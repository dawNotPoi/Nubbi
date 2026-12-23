import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronRight, Ellipsis } from "lucide-react";
import type { ReactElement } from "react";
import type { FileNavigation } from "../../hooks/useFileDirectory";
import type { FileDrag } from "../../hooks/useFileDrag";

interface FileBreadcrumbsProps extends FileNavigation {
  dropZone: FileDrag["dropZone"];
  dropTargetId: FileDrag["dropTargetId"];
}

/**
 * @param props 当前目录链与导航、拖放动作。
 * @returns 保留根目录和最近两级的可拖放路径。
 */
export default function FileBreadcrumbs({
  breadcrumbs,
  navigateBreadcrumb,
  dropZone,
  dropTargetId,
}: FileBreadcrumbsProps): ReactElement {
  const crumbs = breadcrumbs.map((crumb, index) => ({ ...crumb, index }));
  const visible = crumbs.length > 4 ? [crumbs[0], null, ...crumbs.slice(-2)] : crumbs;
  return (
    <nav className="filePath" aria-label="文件夹路径">
      {visible.map((item, index) => (
        <span key={item ? (item._id ?? "root") : "middle"}>
          {index > 0 && <ChevronRight />}
          {item ? (
            <button
              type="button"
              title={item.name}
              data-drop={item._id === dropTargetId}
              aria-current={item.index === crumbs.length - 1 ? "location" : undefined}
              onClick={() => navigateBreadcrumb(item.index)}
              {...dropZone(item._id, item.name)}
            >
              {item.name}
            </button>
          ) : (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger
                render={<Button aria-label="展开路径" variant="ghost" size="icon-xs" />}
              >
                <Ellipsis />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {crumbs.slice(1, -2).map((folder) => (
                  <DropdownMenuItem
                    key={folder._id}
                    onClick={() => navigateBreadcrumb(folder.index)}
                    {...dropZone(folder._id, folder.name)}
                  >
                    <span className="max-w-64 truncate" title={folder.name}>
                      {folder.name}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </span>
      ))}
    </nav>
  );
}
