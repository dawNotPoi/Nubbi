import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { newNote } from "@/api/note";
import { SidebarEmptyNotes, SidebarTreeState } from "./SidebarTreeState";
import { SidebarSectionHeader } from "./SidebarSectionHeader";
import { useNoteTreeQuery } from "./useNoteTreeQuery";
import { createNoteAtom } from "@/store/atom/note/noteMutationAtom";
import { authClient } from "@/lib/auth/auth-client";
import { routes } from "@/utils/routes";
import { useAtomValue } from "jotai";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type ReactElement, useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { RootDropIndicator, RootHeaderDropZone } from "./RootDropZones";
import NoteTree from "./NoteTree";

/**
 * 显示个人笔记目录，保留根级创建与拖放入口。
 * @param props 目录浮层状态回调，用于保持侧栏可用。
 * @returns 目录标题、工具和笔记树状态。
 */
export default function NoteMenu({
  onMenuOpenChange,
}: {
  onMenuOpenChange: (open: boolean) => void;
}): ReactElement {
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const owner = user?.id ?? "";
  const {
    data: rootNotes,
    isError,
    isLoading,
    refetch,
  } = useNoteTreeQuery(owner, null, { enabled: Boolean(owner) });
  const { mutate: createNote, isPending: creating } = useAtomValue(createNoteAtom);
  const [open, setOpen] = useState(true);
  const treeId = useId();
  const navigate = useNavigate();
  const hasRootNotesData = rootNotes !== undefined;

  /** 在当前认证会话中创建根级笔记，成功后进入编辑页。 */
  const createNoteHandler = (): void => {
    if (!owner || creating) return;

    const authSession = requireSession();
    const note = newNote();
    createNote(
      { note },
      {
        onSuccess: () => {
          if (!isCurrentSession(authSession)) return;
          navigate(routes.note(note._id));
        },
      },
    );
  };

  return (
    <section
      aria-label="笔记"
      className="group/notemenu flex min-h-0 flex-1 flex-col [container-type:inline-size] [--note-tools-space:84px] pointer-coarse:[--note-tools-space:132px]"
    >
      <RootHeaderDropZone>
        <SidebarSectionHeader
          action={
            <Button
              pressable
              variant="ghost"
              size="icon-compact"
              className="nubbi-sidebar-tool"
              aria-label="新建笔记"
              title="新建笔记"
              icon={<Plus aria-hidden="true" />}
              loading={creating}
              disabled={!owner}
              onClick={createNoteHandler}
            />
          }
          onToggle={() => {
            setOpen((value) => !value);
          }}
          open={open}
          treeId={treeId}
        />
      </RootHeaderDropZone>
      <div
        id={treeId}
        className="nubbi-sidebar-tree-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain"
      >
        {open && (
          <div className="w-[100cqw] max-w-full pb-3">
            {!owner || (isLoading && !hasRootNotesData) ? (
              <SidebarTreeState depth={0} rows={4} type="loading" />
            ) : isError ? (
              <SidebarTreeState
                depth={0}
                message="笔记加载失败"
                onRetry={() => {
                  refetch();
                }}
                type="error"
              />
            ) : rootNotes && rootNotes.length > 0 ? (
              <>
                <NoteTree notes={rootNotes} ownerId={owner} onMenuOpenChange={onMenuOpenChange} />
                <RootDropIndicator />
              </>
            ) : (
              <SidebarEmptyNotes onCreate={createNoteHandler} creating={creating} />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
