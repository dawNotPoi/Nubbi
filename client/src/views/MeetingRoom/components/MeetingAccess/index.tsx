import type { ReactElement } from "react";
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
export default function MeetingAccess({
  children,
}: MeetingAccessProps): ReactElement {
  const access = useMeetingAccess();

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
    <div className="flex min-h-[100dvh] items-center justify-center bg-surface-subtle p-4 sm:p-6">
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
    </div>
  );
}
