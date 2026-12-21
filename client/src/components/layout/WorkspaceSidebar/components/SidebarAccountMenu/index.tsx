import { toast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth/auth-client";
import { signOut, updateAuthAvatar } from "@/lib/auth/auth-actions";
import { Camera, ChevronsUpDown, KeyRound, LogOut, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useConfirmation } from "@/hooks/useConfirmation";
import AccountDeletionModal from "@/components/account/AccountDeletionModal";
import ApiTokenModal from "@/components/account/ApiTokenModal";
import ChangeAvatarModal from "@/components/account/ChangeAvatarModal";
import Image from "@/components/ui/image";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import AppearanceMenu from "./AppearanceMenu";
import AppearanceEditor from "./AppearanceEditor";

interface SidebarAccountMenuProps {
  menuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
}

/**
 * 在侧栏底部呈现账号入口与原有账户操作。
 * @param props 菜单状态和变更回调，用于侧栏收起时保持菜单可点击。
 * @returns 账号入口、菜单及其原有业务弹窗。
 */
export default function SidebarAccountMenu({
  menuOpen,
  onMenuOpenChange,
}: SidebarAccountMenuProps): React.ReactElement {
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const accountTrigger = useRef<HTMLButtonElement>(null);
  const [deletionModalOpen, setDeletionModalOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [apiTokenModalOpen, setApiTokenModalOpen] = useState(false);
  const confirm = useConfirmation(user?.id);

  /**
   * @returns 退出结果；失败在当前页面反馈，成功由认证动作整页导航。
   */
  const handleSignOut = async (): Promise<void> => {
    onMenuOpenChange(false);
    const result = await signOut();
    if (!result.success) toast.error(result.error?.message || "退出失败，请重试。");
  };

  /** 注销仍先显示原有确认，再进入邮箱验证。 */
  const handleRequestAccountDeletion = () => {
    onMenuOpenChange(false);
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
      <div className="min-w-0">
        <DropdownMenu open={menuOpen} onOpenChange={onMenuOpenChange}>
          <DropdownMenuTrigger
            render={
              <button
                ref={accountTrigger}
                type="button"
                aria-label="账户菜单"
                className="nubbi-sidebar-account flex min-h-12 w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-control text-left"
              >
                <Image
                  className="size-7 shrink-0 rounded-control"
                  src={user?.image || ""}
                  defaultLink="/default.jpg"
                  alt={user?.name}
                />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-text-primary">
                  {user?.name}
                </span>
                <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
              </button>
            }
          />
          <DropdownMenuContent
            align="start"
            sideOffset={8}
            className="nubbi-sidebar-menu w-[var(--anchor-width)] min-w-0"
          >
            <div className="mb-2 border-b border-border-row px-2 pb-3 pt-1">
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="mt-1 truncate text-xs text-text-muted" title={user?.email}>
                {user?.email}
              </p>
            </div>
            <DropdownMenuItem
              onClick={() => {
                onMenuOpenChange(false);
                setAvatarModalOpen(true);
              }}
            >
              <Camera size={16} />
              <span>更换头像</span>
            </DropdownMenuItem>
            <AppearanceMenu />
            <div className="my-1 border-t border-border-row" role="separator" />
            <DropdownMenuItem
              onClick={() => {
                onMenuOpenChange(false);
                setApiTokenModalOpen(true);
              }}
            >
              <KeyRound size={16} />
              <span>密钥管理</span>
            </DropdownMenuItem>
            <div className="my-1 border-t border-border-row" role="separator" />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOut size={16} />
              <span>退出登录</span>
            </DropdownMenuItem>
            <DropdownMenuItem destructive onClick={handleRequestAccountDeletion}>
              <Trash2 size={16} />
              <span>注销账号</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <AppearanceEditor returnFocus={accountTrigger} />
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
