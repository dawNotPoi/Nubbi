import { toast } from "@/components/ui/toast";
import type { AuthSession } from "@/lib/auth/auth-client";
import { isCurrentSession } from "@/lib/auth/auth-navigation";
import { routes } from "@/utils/routes";
import type { NavigateFunction } from "react-router-dom";

/**
 * 桌面笔记库和侧栏共用找回入口。侧栏只加载部分树，因此不估算被移入的子笔记数量。
 * @param navigate 当前工作区导航。
 * @param session 删除发生时的会话，账号切换后忽略旧提示。
 * @param count 可以确认的整棵子树数量。
 * @returns 无返回值。
 */
export function notifyNoteRecycled(
  navigate: NavigateFunction,
  session: AuthSession,
  count?: number,
): void {
  const id = toast.add({
    type: "success",
    title: count ? `已将 ${count} 篇笔记移入回收站` : "已移入回收站",
    timeout: 6000,
    actionProps: {
      children: "查看回收站",
      className: "nubbi-toast-action-inline",
      onClick: () => {
        toast.close(id);
        if (isCurrentSession(session)) void navigate(routes.noteLibraryTrash);
      },
    },
  });
}
