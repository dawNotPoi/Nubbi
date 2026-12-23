import { useCreateNoteDialog } from "@/components/note/createNoteDialogContext";
import { Button, type ButtonProps } from "@/components/ui/button";
import { authClient } from "@/lib/auth/auth-client";
import type { ReactElement } from "react";

type HomeCreateNoteButtonProps = Pick<ButtonProps, "variant" | "size" | "icon" | "className">;

/**
 * 桌面页头使用工作区草稿入口，创建期间禁用按钮。
 * @param props 页头新建按钮的外观。
 * @returns 打开工作区草稿弹窗的按钮。
 */
export default function HomeCreateNoteButton(props: HomeCreateNoteButtonProps): ReactElement {
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const { openDraft, creating } = useCreateNoteDialog();
  return (
    <Button
      {...props}
      aria-label="新建笔记"
      aria-haspopup="dialog"
      disabled={!user?.id}
      loading={creating}
      onClick={() => openDraft()}
    >
      新建笔记
    </Button>
  );
}
