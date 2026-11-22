import type { ReactElement } from "react";
import { routes } from "@/utils/routes";
import { toast } from "@/components/ui/toast";
import { useNavigate, useSearchParams } from "react-router-dom";
import { withSource, resolveAuthSource } from "@/utils/auth";
import { authText } from "../model/authText";
import { AuthCard } from "../components/layout/AuthCard";
import { PasswordResetForm } from "../components/resetPassword/PasswordResetForm";

/**
 * 组合密码重置表单，完成时提示结果并返回登录，替换已完成的历史步骤。
 * @returns 密码重置内容。
 */
export default function ResetPasswordPage(): ReactElement {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const source = resolveAuthSource(searchParams.get("source"));
  const loginPath = withSource(routes.login, source);

  return (
    <AuthCard step="reset" text={authText.pages.reset}>
      <PasswordResetForm
        onBack={() => navigate(loginPath)}
        onDone={() => {
          toast.success(authText.resetPassword.success);
          navigate(loginPath, { replace: true });
        }}
      />
    </AuthCard>
  );
}
