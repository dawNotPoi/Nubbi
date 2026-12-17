import { Fragment, type ReactElement } from "react";
import { ContextMenuItem, ContextMenuSeparator } from "@/components/ui/context-menu";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import type { FileListItem } from "@shared/contracts/file";
import type { ListBindings, RunFileAction } from "../../../types";
import { fileRowMenu } from "./fileRowMenu";

interface FileRowActionsProps {
  context?: boolean;
  targets: FileListItem[];
  run: RunFileAction;
  hints?: ListBindings["hints"];
}

/**
 * @param props 本次操作的目标、菜单类型及可选提示。
 * @returns 行尾和右键菜单的同一份动作列表。
 */
export default function FileRowActions({
  context,
  targets,
  run,
  hints,
}: FileRowActionsProps): ReactElement {
  const Option = context ? ContextMenuItem : DropdownMenuItem;
  return (
    <>
      {fileRowMenu(targets, hints).map(({ label, icon: Icon, action, hint, divider }) => (
        <Fragment key={action}>
          {divider && (context ? <ContextMenuSeparator /> : <hr className="menuBoundary" />)}
          <Option destructive={action === "remove"} onClick={() => run(action, targets)}>
            <Icon />
            <span>{label}</span>
            {hint && <kbd>{hint}</kbd>}
          </Option>
        </Fragment>
      ))}
    </>
  );
}
