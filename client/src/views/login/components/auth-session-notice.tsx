import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";

interface AuthSessionNoticeProps {
  loading: boolean;
  onRetry: () => void;
}

/**
 * 在认证卡片内呈现连接异常，重试仍交给唯一会话协调器。
 * @param props 重新确认的等待状态与回调。
 * @returns 保留原页面的连接提示与重试入口。
 */
export function AuthSessionNotice({ loading, onRetry }: AuthSessionNoticeProps): ReactElement {
  return (
    <div className="auth-notice mb-5 flex items-center gap-2" role="alert">
      <p className="min-w-0 flex-1">连接暂时中断，原页面已保留。</p>
      <Button
        className="min-h-11 shrink-0"
        variant="outline"
        loading={loading}
        onClick={() => void onRetry()}
      >
        重新确认
      </Button>
    </div>
  );
}
