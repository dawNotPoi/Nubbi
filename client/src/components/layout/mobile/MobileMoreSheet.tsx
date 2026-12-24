import { toast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth/auth-client";
import { signOut, updateAuthAvatar } from "@/lib/auth/auth-actions";
import { routes } from "@/utils/routes";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetGroup,
  SheetHeader,
  SheetRow,
  SheetTitle,
} from "@/components/ui/sheet";
import { useConfirmation } from "@/hooks/useConfirmation";
import {
  Camera,
  ChevronRight,
  KeyRound,
  LogOut,
  Presentation,
  Trash2,
  UserRoundX,
  type LucideIcon,
} from "lucide-react";
import { type ReactElement, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AccountDeletionModal from "@/components/account/AccountDeletionModal";
import ApiTokenModal from "@/components/account/ApiTokenModal";
import ChangeAvatarModal from "@/components/account/ChangeAvatarModal";
import Image from "@/components/ui/image";
import MobileAppearanceSection from "./MobileAppearanceSection";
import MobileIconSlot from "./MobileIconSlot";

type MobileMoreSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * 导向二级页面或弹窗的行使用箭头，直接执行的账户操作不带箭头。
 * @param props 入口图标、名称与打开动作。
 * @returns 带去向提示的面板入口。
 */
function MoreLinkRow({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}): ReactElement {
  return (
    <SheetRow className="[&>svg]:size-4 [&>svg]:text-text-placeholder" onClick={onClick}>
      <MobileIconSlot>
        <Icon />
      </MobileIconSlot>
      <span className="flex-1">{label}</span>
      <ChevronRight aria-hidden="true" />
    </SheetRow>
  );
}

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
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-panel border border-border-row bg-surface-subtle px-3 py-2.5">
              <Image
                key={user?.image}
                alt=""
                className="size-10 shrink-0 rounded-full object-cover"
                defaultLink="/default.jpg"
                src={user?.image || ""}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold text-text-primary">
                  {user?.name || "Nubbi 用户"}
                </div>
                <div className="truncate text-xs text-text-subtle">{user?.email}</div>
              </div>
            </div>

            <section>
              <h3 className="mb-1.5 px-1 text-[11.5px] font-medium text-text-subtle">工作区</h3>
              <SheetGroup>
                <MoreLinkRow icon={Presentation} label="会议" onClick={() => go(routes.meetings)} />
                <MoreLinkRow icon={Trash2} label="回收站" onClick={() => go(routes.noteTrash)} />
              </SheetGroup>
            </section>

            <section>
              <h3 className="mb-1.5 px-1 text-[11.5px] font-medium text-text-subtle">偏好与账户</h3>
              <SheetGroup>
                <MobileAppearanceSection />
                <MoreLinkRow
                  icon={Camera}
                  label="更换头像"
                  onClick={() => {
                    onOpenChange(false);
                    setAvatarModalOpen(true);
                  }}
                />
                <MoreLinkRow
                  icon={KeyRound}
                  label="密钥管理"
                  onClick={() => {
                    onOpenChange(false);
                    setApiTokenModalOpen(true);
                  }}
                />
              </SheetGroup>
            </section>

            <SheetGroup role="group" aria-label="账户安全">
              <SheetRow onClick={handleLogout}>
                <MobileIconSlot>
                  <LogOut />
                </MobileIconSlot>
                退出登录
              </SheetRow>
              <SheetRow
                className="text-[var(--danger-text)] hover:bg-[var(--danger-bg)]"
                onClick={requestAccountDeletion}
              >
                <MobileIconSlot danger>
                  <UserRoundX />
                </MobileIconSlot>
                注销账号
              </SheetRow>
            </SheetGroup>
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
