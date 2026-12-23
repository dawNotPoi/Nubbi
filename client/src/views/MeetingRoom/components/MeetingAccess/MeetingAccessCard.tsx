import type { Meeting } from "@/api/meeting";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Clock3, LoaderCircle, Video } from "lucide-react";
import type { ReactElement } from "react";
import { isMeetingEnded } from "@/components/meeting/access";
import { meetingRequiresPassword } from "./meetingAccess";

type MeetingAccessCardProps = {
  meeting: Meeting | null;
  password: string;
  loading: boolean;
  submitting: boolean;
  isAuthenticated: boolean;
  onPasswordChange: (password: string) => void;
  onSubmit: () => Promise<void>;
  onOpenLoginModal: () => void;
  onReturnHome: () => void;
};

/**
 * 展示会议访问状态，并保留密码校验和登录入口。
 * @param props 会议、校验状态及进入会议的操作。
 * @returns 会议访问卡片。
 */
export default function MeetingAccessCard({
  meeting,
  password,
  loading,
  submitting,
  isAuthenticated,
  onPasswordChange,
  onSubmit,
  onOpenLoginModal,
  onReturnHome,
}: MeetingAccessCardProps): ReactElement {
  const requiresPassword = meeting && meetingRequiresPassword(meeting);

  return (
    <div className="w-full min-w-0 max-w-md space-y-5 rounded-panel border border-border-default bg-surface p-4 wrap-anywhere shadow-sm max-md:my-auto md:p-6">
      <div className="flex items-center gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-control border border-border-default bg-surface-subtle text-text-primary">
          <Video className="size-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-text-primary">进入会议室</h2>
          <p className="text-sm text-text-muted">
            {isAuthenticated ? "完成入会验证后即可设置设备。" : "请先登录，再验证会议邀请。"}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-8">
          <LoaderCircle
            className="size-5 animate-spin text-text-muted motion-reduce:animate-none"
            role="status"
            aria-label="正在加载会议"
          />
        </div>
      ) : !isAuthenticated ? (
        <Button className="max-md:w-full" variant="primary" onClick={onOpenLoginModal}>
          登录后进入
        </Button>
      ) : !meeting ? (
        <>
          <div
            role="alert"
            className="rounded-control bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger-text)]"
          >
            未找到对应的会议房间。
          </div>
          <Button className="w-full md:hidden" variant="primary" onClick={onReturnHome}>
            返回首页
          </Button>
        </>
      ) : isMeetingEnded(meeting) ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-control border border-border-row bg-[var(--status-inbox-bg)] p-4 text-[var(--status-inbox-text)]"
          >
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--status-inbox-bg)] text-[var(--status-inbox-text)]">
                <Clock3 className="size-5" aria-hidden="true" />
              </div>
              <div>
                <div className="font-medium">会议已结束</div>
                <div className="mt-1 text-sm text-[var(--status-inbox-text)]">
                  当前会议已超过预定结束时间，不能再进入房间。
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-control bg-bg-panel px-4 py-3">
            <div className="text-sm text-text-muted">会议主题</div>
            <div className="mt-1 font-medium text-text-primary">{meeting.title}</div>
          </div>

          <Button className="max-md:w-full" variant="primary" onClick={onReturnHome}>
            返回首页
          </Button>
        </div>
      ) : (
        <>
          <div className="rounded-control bg-bg-panel px-4 py-3">
            <div className="text-sm text-text-muted">会议主题</div>
            <div className="mt-1 font-medium text-text-primary">{meeting.title}</div>
          </div>

          {requiresPassword && (
            <div className="space-y-2">
              <label
                htmlFor="meeting-access-password"
                className="text-sm font-medium text-text-primary"
              >
                会议密码
              </label>
              <PasswordInput
                id="meeting-access-password"
                className="max-md:scroll-mb-20"
                enterKeyHint="go"
                placeholder="请输入会议密码"
                value={password}
                onChange={(event) => onPasswordChange(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.nativeEvent.isComposing &&
                    event.keyCode !== 229 &&
                    !submitting
                  ) {
                    void onSubmit();
                  }
                }}
              />
            </div>
          )}

          <div className="flex flex-wrap gap-3 [&_button]:min-h-11">
            <Button
              className="max-md:w-full"
              variant="primary"
              loading={submitting}
              onClick={() => void onSubmit()}
            >
              {requiresPassword ? "验证并进入" : "直接进入会议室"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
