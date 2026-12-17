// 目录节点含私有 Hook，热更新其结构时重建节点，避免复用旧状态槽。
// @refresh reset
import { Note } from "@/api/note";
import { SidebarEmptyNotes, SidebarTreeState } from "./SidebarTreeState";
import { SidebarTreeItem } from "./SidebarTreeItem";
import { useDeleteNote } from "../../hooks/useDeleteNote";
import { useNoteTreeQuery } from "./useNoteTreeQuery";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { createNoteExpandedAtom, updateNoteExpansionAtom } from "@/store/atom/note/noteAtom";
import { useDraggable } from "@dnd-kit/core";
import clsx from "clsx";
import { useAtomValue, useSetAtom } from "jotai";
import { type ReactElement, useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useParams } from "react-router-dom";
import { type NoteDragData, noteDragId } from "../../model/noteDrag";
import { useNoteDropTarget } from "./useNoteDropTarget";
import { Button } from "@/components/ui/button";
import CreateNoteDialog from "@/components/note/CreateNoteDialog";

type NoteTreeProps = {
  notes: Note[];
  ownerId: string;
  onMenuOpenChange: (open: boolean) => void;
  depth?: number;
};

type NoteTreeNodeProps = {
  note: Note;
  ownerId: string;
  onMenuOpenChange: (open: boolean) => void;
  depth: number;
};

type NoteChildrenProps = {
  noteId: string;
  ownerId: string;
  onMenuOpenChange: (open: boolean) => void;
  depth: number;
};

/** 按需加载子笔记，沿层级传递菜单状态以保持侧栏浮层。 */
function NoteChildren({
  noteId,
  ownerId,
  depth,
  onMenuOpenChange,
}: NoteChildrenProps): ReactElement {
  const { data: children, isError, isPending, refetch } = useNoteTreeQuery(ownerId, noteId);
  if (isPending) {
    return <SidebarTreeState depth={depth} rows={3} type="loading" />;
  }

  if (isError) {
    return (
      <SidebarTreeState
        depth={depth}
        message="子笔记加载失败"
        onRetry={() => {
          refetch();
        }}
        type="error"
      />
    );
  }

  if (children.length === 0) {
    return <SidebarEmptyNotes depth={depth} />;
  }

  return (
    <NoteTree
      depth={depth}
      notes={children}
      ownerId={ownerId}
      onMenuOpenChange={onMenuOpenChange}
    />
  );
}

/** 管理单篇笔记展开、拖放与草稿，删除仍调用既有业务流程。 */
function NoteTreeNode({ note, ownerId, depth, onMenuOpenChange }: NoteTreeNodeProps): ReactElement {
  const { Id: activeNoteId } = useParams();
  const [draftOpen, setDraftOpen] = useState(false);

  // 草稿打开期间保持悬浮侧栏，避免移出目录后卸载编辑弹窗。
  useEffect(() => {
    if (!draftOpen) return;
    onMenuOpenChange(true);
    return () => onMenuOpenChange(false);
  }, [draftOpen, onMenuOpenChange]);
  const expandedAtom = useMemo(() => createNoteExpandedAtom(note._id), [note._id]);
  const open = useAtomValue(expandedAtom);
  const updateExpansion = useSetAtom(updateNoteExpansionAtom);
  const deleteNote = useDeleteNote();

  const {
    isDragging,
    listeners,
    setNodeRef: setDragRef,
  } = useDraggable({
    id: noteDragId(note._id),
    data: { type: "note", note } satisfies NoteDragData,
  });

  /** 新建子笔记和悬停拖入都只展开目标节点，避免重复触发时收起。 */
  const expand = (): void => updateExpansion(note._id, "expand");

  const { dropClassName, setNodeRef: setDropRef } = useNoteDropTarget(note, {
    expanded: open,
    onExpand: expand,
  });

  const action = (
    <>
      <CreateNoteDialog
        parent={note}
        onTrigger={expand}
        onOpenChange={setDraftOpen}
        renderTrigger={(openDraft) => (
          <Button
            pressable
            variant="ghost"
            size="icon-compact"
            className="nubbi-sidebar-tool"
            aria-label={`创建子笔记：${normalizeNoteTitle(note.title)}`}
            title="创建子笔记"
            onClick={openDraft}
          >
            <Plus aria-hidden="true" />
          </Button>
        )}
      />
      <Button
        pressable
        variant="ghost"
        size="icon-compact"
        className="nubbi-sidebar-tool"
        aria-label={`删除笔记：${normalizeNoteTitle(note.title)}`}
        title="删除笔记（移入回收站）"
        onClick={() => deleteNote({ noteId: note._id, parentId: note.parentId })}
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </>
  );

  return (
    <>
      <div
        className={clsx(isDragging && "opacity-40")}
        ref={(element) => {
          setDragRef(element);
          setDropRef(element);
        }}
        {...listeners}
      >
        <SidebarTreeItem
          action={action}
          active={note._id === activeNoteId}
          className={dropClassName}
          depth={depth}
          expanded={open}
          onToggle={() => {
            updateExpansion(note._id, "toggle");
          }}
          title={normalizeNoteTitle(note.title)}
          to={`/note/${note._id}`}
        />
      </div>
      {open ? (
        <NoteChildren
          depth={depth + 1}
          noteId={note._id}
          ownerId={ownerId}
          onMenuOpenChange={onMenuOpenChange}
        />
      ) : null}
    </>
  );
}

/**
 * 渲染当前层笔记并递归加载已展开的子层级。
 * @param props 当前层笔记、账号、深度与菜单状态回调。
 * @returns 笔记目录列表。
 */
export default function NoteTree({
  notes,
  ownerId,
  depth = 0,
  onMenuOpenChange,
}: NoteTreeProps): ReactElement {
  return (
    <div>
      {notes.map((note) => (
        <NoteTreeNode
          depth={depth}
          key={note._id}
          note={note}
          ownerId={ownerId}
          onMenuOpenChange={onMenuOpenChange}
        />
      ))}
    </div>
  );
}
