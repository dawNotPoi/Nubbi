import { CheckCircle2, Info, TriangleAlert } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

/**
 * 在认证卡片内呈现需要持续可见的结果，不再嵌套另一张提示卡。
 * @param props 提示内容及语义状态；颜色仅用于无底色的线性图标。
 * @returns 使用礼貌播报的紧凑状态说明。
 */
export function AuthFeedback({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "success" | "warning";
}): ReactElement {
  const Icon = tone === "success" ? CheckCircle2 : tone === "warning" ? TriangleAlert : Info;
  return (
    <div className="auth-feedback" data-tone={tone} role="status">
      <span className="auth-feedback-icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <p>{children}</p>
    </div>
  );
}
