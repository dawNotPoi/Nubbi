import type { ReactElement } from "react";
import { authText } from "../../model/authText";
import { AuthCard } from "../layout/AuthCard";
import { EmailVerificationForm } from "./EmailVerificationForm";

interface VerificationContentProps {
  email: string;
  onBack: () => void;
  onVerified: () => void;
}

/**
 * 为注册入口的已有未验证账号组合邮箱说明与验证表单。
 * @param props 待验证邮箱、返回动作和验证成功回调。
 * @returns 聚焦标题的邮箱验证内容。
 */
export function VerificationContent({
  email,
  onBack,
  onVerified,
}: VerificationContentProps): ReactElement {
  return (
    <AuthCard
      step="verify"
      text={{
        ...authText.pages.verify,
        description: `${authText.pages.verify.description} ${email}`,
      }}
      focusHeading
    >
      <EmailVerificationForm email={email} onBack={onBack} onVerified={onVerified} />
    </AuthCard>
  );
}
