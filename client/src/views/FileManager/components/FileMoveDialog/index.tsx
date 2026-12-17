import { getAllFolders, getMoveConflicts } from "@/api/file";
import type { FileBreadcrumb, FileListItem } from "@shared/contracts/file";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { requireSession } from "@/lib/auth/auth-navigation";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Folder } from "lucide-react";
import { useState, type ReactElement } from "react";
import { buildFolderTree, type FolderTreeNode } from "./folderTree";
import "./style.css";

interface FileMoveDialogProps {
  breadcrumbs: FileBreadcrumb[];
  targets: FileListItem[];
  onClose: () => void;
  onConfirm: (targetFolderId: string | null) => Promise<boolean>;
}

/** 只让当前已知可用的目录接受选择，保留完整名称的悬停提示。 */
function FolderTarget({
  node,
  selected,
  onSelect,
}: {
  node: FolderTreeNode;
  selected: string | null | undefined;
  onSelect: (id: string | null) => void;
}): ReactElement {
  return (
    <>
      <button
        type="button"
        disabled={!!node.reason}
        aria-pressed={node.id === selected}
        onClick={() => onSelect(node.id)}
      >
        {node.id && <ChevronRight />}
        <Folder />
        <span title={node.name}>{node.name}</span>
        {node.id === selected && <Check />}
        {node.reason && <small>{node.reason}</small>}
      </button>
      {node.children.length > 0 && (
        <div className="folderBranch">
          {node.children.map((child) => (
            <FolderTarget key={child.id} node={child} selected={selected} onSelect={onSelect} />
          ))}
        </div>
      )}
    </>
  );
}

/**
 * @param props 当前目录、移动目标和确认动作。
 * @returns 带同名冲突和层级提示的移动面板。
 */
export default function FileMoveDialog({
  breadcrumbs,
  targets,
  onClose,
  onConfirm,
}: FileMoveDialogProps): ReactElement {
  const ownerId = requireSession().user.id;
  const currentId = breadcrumbs[breadcrumbs.length - 1]?._id ?? null;
  const [destination, setDestination] = useState<string | null>();
  const items = targets.map(({ _id, kind }) => ({ id: _id, kind }));
  const tree = useQuery({
    queryKey: ["account", ownerId, "file-move-targets", currentId, items],
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const [folders, conflicts] = await Promise.all([getAllFolders(), getMoveConflicts(items)]);
      return buildFolderTree(folders, targets, currentId, conflicts);
    },
  });

  /** 锁内复查失败时保留弹窗并更新目标，避免再次提交同一个过期选择。 */
  const confirm = async (): Promise<void> => {
    if (destination === undefined || !tree.data) throw new Error("请选择目标目录");
    if (await onConfirm(destination)) return;
    setDestination(undefined);
    void tree.refetch();
    throw new Error("移动未完成");
  };

  return (
    <Modal
      open
      title={targets.length > 1 ? "移动 " + targets.length + " 个项目" : "移动到"}
      width={450}
      onCancel={onClose}
      cancelText="取消"
      okText="移动到此处"
      okButtonProps={{ disabled: destination === undefined || tree.isFetching || tree.isError }}
      onOk={confirm}
    >
      {tree.isFetching ? (
        <div className="grid min-h-48 place-items-center">
          <Spinner />
        </div>
      ) : tree.isError ? (
        <div className="grid min-h-48 place-items-center text-sm text-text-muted">
          <p>加载文件夹失败</p>
          <Button variant="outline" onClick={() => void tree.refetch()}>
            重新加载
          </Button>
        </div>
      ) : (
        tree.data && (
          <div className="folderPicker">
            <FolderTarget node={tree.data} selected={destination} onSelect={setDestination} />
          </div>
        )
      )}
    </Modal>
  );
}
