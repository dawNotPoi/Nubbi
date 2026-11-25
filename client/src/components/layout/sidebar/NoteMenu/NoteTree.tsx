// 目录节点含私有 Hook，热更新其结构时重建节点，避免复用旧状态槽。
// @refresh reset
import { Note } from "@/api/note";
import {
  SidebarEmptyNotes,
  SidebarTreeItem,
  SidebarTreeState,
} from "../components";
import { useDeleteNote } from "../hooks/useDeleteNote";
import { useNoteTreeQuery } from "../hooks/useNoteTreeQuery";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { expandedNodesAtom } from "@/store/atom/note/noteAtom";
import { useDraggable } from "@dnd-kit/core";
import clsx from "clsx";
import { useAtom } from "jotai";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useParams } from "react-router-dom";
import { type NoteDragData, noteDragId } from "../NoteDnd/model";
import { useNoteDropTarget } from "../NoteDnd/useNoteDropTarget";
import { Button } from "@/components/ui/button";
import { CreateNoteDialog } from "@/components/note/create-note/CreateNoteDialog";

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
function NoteChildren({ noteId, ownerId, depth, onMenuOpenChange }: NoteChildrenProps) {
  const {
    data: children,
    isError,
    isPending,
    refetch,
  } = useNoteTreeQuery(ownerId, noteId);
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

  return <NoteTree depth={depth} notes={children} ownerId={ownerId} onMenuOpenChange={onMenuOpenChange} />;
}

/** 管理单篇笔记展开、拖放与草稿，删除仍调用既有业务流程。 */
function NoteTreeNode({ note, ownerId, depth, onMenuOpenChange }: NoteTreeNodeProps) {
  const { Id } = useParams();
  const [draftOpen, setDraftOpen] = useState(false);

  // 草稿打开期间保持悬浮侧栏，避免移出目录后卸载编辑弹窗。
  useEffect(() => {
    if (!draftOpen) return;
    onMenuOpenChange(true);
    return () => onMenuOpenChange(false);
  }, [draftOpen, onMenuOpenChange]);
  const [expandedNodes, setExpandedNodes] = useAtom(expandedNodesAtom);
  const deleteNote = useDeleteNote();
  const open = expandedNodes.includes(note._id);

  const {
    isDragging,
    listeners,
    setNodeRef: setDragRef,
  } = useDraggable({
    id: noteDragId(note._id),
    data: { type: "note", note } satisfies NoteDragData,
  });

  /** 更新共享展开集合，供拖放展开与箭头操作复用。 */
  const setOpen = (nextOpen: boolean | ((prev: boolean) => boolean)) => {
    setExpandedNodes((prev) => {
      const currentOpen = prev.includes(note._id);
      const resolvedOpen =
        typeof nextOpen === "function" ? nextOpen(currentOpen) : nextOpen;

      if (resolvedOpen) {
        return currentOpen ? prev : [...prev, note._id];
      }

      return prev.filter((id) => id !== note._id);
    });
  };

  const { dropClassName, setNodeRef: setDropRef } = useNoteDropTarget(note, {
    expanded: open,
    onExpand: () => {
      setOpen(true);
    },
  });

  const action = (
    <>
      <CreateNoteDialog
        parent={note}
        onTrigger={() => setOpen(true)}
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
          active={note._id === Id}
          className={dropClassName}
          depth={depth}
          expanded={open}
          onToggle={() => {
            setOpen((value) => !value);
          }}
          title={normalizeNoteTitle(note.title)}
          to={`/note/${note._id}`}
        />
      </div>
      {open ? (
        <NoteChildren depth={depth + 1} noteId={note._id} ownerId={ownerId} onMenuOpenChange={onMenuOpenChange} />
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
}: NoteTreeProps) {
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
