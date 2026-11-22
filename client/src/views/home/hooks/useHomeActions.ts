import { isAccountScopeCurrent, requireAccountScope } from "@/lib/auth/account-scope";
import { newNote } from "@/api/note";
import { useAuth } from "@/hooks/useAuth";
import { createNoteAtom } from "@/store/atom/note/noteMutationAtom";
import { routes } from "@/utils/routes";
import { useAtomValue } from "jotai";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

/**
 * 复用现有创建流程，为首页管理新建笔记与会议弹窗。
 * @returns 工具栏状态和真实业务回调。
 */
export function useHomeActions() {
  const { user } = useAuth();
  const mutation = useAtomValue(createNoteAtom);
  const navigate = useNavigate();
  const [meetingOpen, setMeetingOpen] = useState(false);

  /** 创建期间禁用重复操作，切换账号后不导航到旧账号的笔记。 */
  const createNote = (): void => {
    if (!user?.id || mutation.isPending) return;
    const scope = requireAccountScope();
    const note = newNote();
    mutation.mutate({ note }, {
      onSuccess: () => {
        if (isAccountScopeCurrent(scope)) navigate(routes.note(note._id));
      },
    });
  };

  return { createNote, creating: mutation.isPending, meetingOpen, setMeetingOpen };
}
