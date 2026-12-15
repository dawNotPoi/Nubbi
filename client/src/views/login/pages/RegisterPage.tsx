import { useState, type ReactElement } from "react";
import { routes } from "@/utils/routes";
import { toast } from "@/components/ui/toast";
import { useNavigate, useSearchParams } from "react-router-dom";
import { withSource, resolveAuthSource } from "@/utils/auth";
import { authText } from "../model/authText";
import { AuthCard } from "../components/layout/AuthCard";
import { RegisterForm } from "../components/register/RegisterForm";
import { VerificationContent } from "../components/verification/VerificationContent";

/**
 * 组合注册及已有账号的邮箱验证步骤，不保存注册密码。
 * @returns 注册表单或邮箱验证内容。
 */
export default function RegisterPage(): ReactElement {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const source = resolveAuthSource(searchParams.get("source"));
  const loginPath = withSource(routes.login, source);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);

  if (verificationEmail !== null) {
    return (
      <VerificationContent
        email={verificationEmail}
        onBack={() => navigate(loginPath)}
        onVerified={() => {
          toast.success("邮箱验证成功，请登录。");
          navigate(loginPath, { replace: true });
        }}
      />
    );
  }

  return (
    <AuthCard step="register" text={authText.pages.register}>
      <RegisterForm
        onBack={() => navigate(loginPath)}
        onRegistered={() => {
          toast.info("账号已创建，自动登录未完成，请继续登录。");
          navigate(loginPath, { replace: true });
        }}
        onVerify={setVerificationEmail}
      />
    </AuthCard>
  );
}
