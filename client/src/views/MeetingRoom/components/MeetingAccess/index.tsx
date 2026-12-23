import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";
import { useEffect, useRef, type ReactElement } from "react";
import type { MeetingRoomProps } from "../../types";
import MeetingAccessCard from "./MeetingAccessCard";
import MeetingLoginModal from "./MeetingLoginModal";
import { useMeetingAccess } from "./useMeetingAccess";

type MeetingAccessProps = {
  /** 访问凭证就绪后渲染的会议室内容，参数为已授权的会议基础信息。 */
  children: (props: MeetingRoomProps) => ReactElement;
};

/**
 * 校验用户登录态、会议免密邀请与入会密码；凭证就绪前渲染登录引导与密码校验卡片，通过后渲染下游内容。
 * @param props 通过后渲染会议室内容的渲染函数。
 * @returns 登录弹窗与居中密码校验卡片，或已授权的会议室内容。
 */
export default function MeetingAccess({ children }: MeetingAccessProps): ReactElement {
  const access = useMeetingAccess();
  const mobile = useIsMobile();
  const shellRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const shell = shellRef.current;
    const viewport = window.visualViewport;
    if (!mobile || !shell || !viewport) return;

    /**
     * 部分浏览器弹出键盘时只缩短可视视口，给密码下方的验证按钮也留出滚动空间。
     * @returns 无返回值。
     */
    const fitAccessForm = (): void => {
      if (viewport.scale !== 1) return;
      shell.style.height = `${viewport.height}px`;
      const focused = document.activeElement;
      if (focused instanceof HTMLInputElement && shell.contains(focused)) {
        focused.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };

    fitAccessForm();
    viewport.addEventListener("resize", fitAccessForm);
    return () => {
      viewport.removeEventListener("resize", fitAccessForm);
      shell.style.removeProperty("height");
    };
  }, [access.meetingAccessToken, mobile]);

  if (access.meetingAccessToken) {
    return children({
      meetingTitle: access.meeting?.title || "",
      meetingHostId: access.meeting?.hostId || "",
      meetingStartTime: access.meeting?.startTime,
      meetingAccessToken: access.meetingAccessToken,
      onAccessRejected: access.rejectAccess,
    });
  }

  return (
    <main
      ref={shellRef}
      className={cn(
        "flex justify-center bg-surface-subtle md:min-h-dvh md:items-center md:p-6",
        "max-md:h-dvh max-md:overflow-y-auto",
        "max-md:pt-[max(16px,env(safe-area-inset-top))] max-md:pb-[max(16px,env(safe-area-inset-bottom))]",
        "max-md:pl-[max(16px,env(safe-area-inset-left))] max-md:pr-[max(16px,env(safe-area-inset-right))]",
      )}
    >
      <MeetingLoginModal
        open={access.loginModalOpen}
        loading={access.authLoading}
        onClose={access.closeLoginModal}
        onOpenLoginPage={access.openLoginPage}
        onGitHubSignIn={access.signInWithGitHub}
        onGoogleSignIn={access.signInWithGoogle}
      />
      <MeetingAccessCard
        meeting={access.meeting}
        password={access.password}
        loading={access.loading}
        submitting={access.submitting}
        isAuthenticated={access.isAuthenticated}
        onPasswordChange={access.setPassword}
        onSubmit={access.submitPassword}
        onOpenLoginModal={access.openLoginModal}
        onReturnHome={access.returnHome}
      />
    </main>
  );
}
