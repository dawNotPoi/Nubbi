import { toast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth/auth-client";
import { signOut, updateAuthAvatar } from "@/lib/auth/auth-actions";
import { routes } from "@/utils/routes";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetRow,
  SheetSeparator,
  SheetTitle,
} from "@/components/ui/sheet";
import { useConfirmation } from "@/hooks/useConfirmation";
import { Camera, KeyRound, LogOut, Presentation, Trash2, UserRoundX } from "lucide-react";
import { type ReactElement, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AccountDeletionModal from "@/components/account/AccountDeletionModal";
import ApiTokenModal from "@/components/account/ApiTokenModal";
import ChangeAvatarModal from "@/components/account/ChangeAvatarModal";
import Image from "@/components/ui/image";
import MobileAppearanceSection from "./MobileAppearanceSection";

type MobileMoreSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * 承载现有更多面板中的低频全局入口。
 * @param props 面板可见状态与切换回调。
 * @returns 全局入口面板。
 */
export default function MobileMoreSheet({
  open,
  onOpenChange,
}: MobileMoreSheetProps): ReactElement {
  const navigate = useNavigate();
  const location = useLocation();
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [apiTokenModalOpen, setApiTokenModalOpen] = useState(false);
  const [deletionModalOpen, setDeletionModalOpen] = useState(false);
  const confirm = useConfirmation(user?.id);

  /**
   * 离开更多面板时保留来源页面，便于二级页面返回。
   * @param path 目标站内路径。
   * @returns 无返回值。
   */
  const go = (path: string): void => {
    onOpenChange(false);
    navigate(path, {
      state: {
        mobileReturnTo: `${location.pathname}${location.search}${location.hash}`,
      },
    });
  };

  /**
   * 先收起面板，再交给统一会话流程退出账号。
   * @returns 无返回值。
   */
  const handleLogout = (): void => {
    onOpenChange(false);
    void signOut().then((result) => {
      if (!result.success) toast.error(result.error?.message || "退出失败，请重试。");
    });
  };

  /**
   * 注销账号前先显示风险说明，确认后进入验证。
   * @returns 无返回值。
   */
  const requestAccountDeletion = (): void => {
    onOpenChange(false);
    confirm({
      title: "确认注销账号？",
      content: "注销会删除账号、登录会话以及个人数据。继续后需要邮箱验证码验证。",
      okText: "继续验证",
      cancelText: "取消",
      danger: true,
      onOk: () => setDeletionModalOpen(true),
    });
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          showClose
          header={
            <SheetHeader className="mb-0 min-h-7 pr-0">
              <SheetTitle>更多</SheetTitle>
              <SheetDescription className="sr-only">会议、回收站、外观与账户设置</SheetDescription>
            </SheetHeader>
          }
        >
          <div className="space-y-0.5">
            <SheetRow onClick={() => go(routes.meetings)}>
              <span className="grid size-8 shrink-0 place-items-center rounded-control bg-[var(--entity-meeting-soft)] text-[var(--entity-meeting)]">
                <Presentation aria-hidden="true" className="size-5" />
              </span>
              <span className="flex-1">会议</span>
            </SheetRow>
            <SheetRow onClick={() => go(routes.noteTrash)}>
              <span className="grid size-8 shrink-0 place-items-center rounded-control bg-[var(--danger-bg)] text-[var(--danger-text)]">
                <Trash2 aria-hidden="true" className="size-5" />
              </span>
              <span className="flex-1">回收站</span>
            </SheetRow>
          </div>

          <SheetSeparator />
          <MobileAppearanceSection />
          <SheetSeparator />

          <div className="flex min-h-14 items-center gap-3 px-2.5 py-1">
            <Image
              alt={user?.name || "用户头像"}
              className="size-9 rounded-full object-cover"
              defaultLink="/default.jpg"
              src={user?.image || ""}
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-medium text-text-primary">
                {user?.name || "Nubbi 用户"}
              </div>
              <div className="truncate text-[12px] text-text-muted">{user?.email}</div>
            </div>
          </div>

          <div className="mt-1 space-y-0.5">
            <SheetRow
              onClick={() => {
                onOpenChange(false);
                setAvatarModalOpen(true);
              }}
            >
              <Camera />
              <span>更换头像</span>
            </SheetRow>
            <SheetRow
              onClick={() => {
                onOpenChange(false);
                setApiTokenModalOpen(true);
              }}
            >
              <KeyRound />
              <span>密钥管理</span>
            </SheetRow>
            <SheetRow onClick={handleLogout}>
              <LogOut />
              <span>退出登录</span>
            </SheetRow>
            <SheetRow
              className="text-[var(--danger-text)] [&>svg]:text-[var(--danger-text)] active:bg-[var(--danger-bg)] hover:bg-[var(--danger-bg)]"
              onClick={requestAccountDeletion}
            >
              <UserRoundX />
              <span>注销账号</span>
            </SheetRow>
          </div>
        </SheetContent>
      </Sheet>

      <AccountDeletionModal
        open={deletionModalOpen}
        userEmail={user?.email}
        onClose={() => setDeletionModalOpen(false)}
      />
      <ChangeAvatarModal
        open={avatarModalOpen}
        currentImage={user?.image || undefined}
        onClose={() => setAvatarModalOpen(false)}
        onConfirm={updateAuthAvatar}
      />
      <ApiTokenModal open={apiTokenModalOpen} onClose={() => setApiTokenModalOpen(false)} />
    </>
  );
}
