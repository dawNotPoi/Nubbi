import { useState, type ReactElement } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordResetForm } from "./components/password-reset-form";
import { AuthCardHeader } from "./components/auth-card-header";
import { AuthShell } from "./components/auth-shell";

/**
 * 保留邮件参数预填及成功态，字段与登录页密码找回共用实现。
 * @returns 独立密码重置页面。
 */
export function ResetPasswordPage(): ReactElement {
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const [done, setDone] = useState(false);
  return (
    <AuthShell>
      <div className="auth-form">
        <AuthCardHeader
          title={done ? "密码已更新" : "设置新的密码"}
          description={done ? "现在可以使用新密码登录，继续收好你的灵感。" : "请输入邮箱验证码，并设置新的登录密码。"}
        />
        {done ? (
          <div className="space-y-4">
            <Alert tone="success" title="密码已更新">现在可以返回登录页，使用新密码重新登录。</Alert>
            <Button className="h-12 w-full" variant="primary" onClick={() => navigate("/login")}>返回登录</Button>
          </div>
        ) : (
          <PasswordResetForm
            initialEmail={params.get("email") ?? ""}
            initialCode={params.get("code") ?? ""}
            allowSend={false}
            onDone={() => setDone(true)}
          />
        )}
      </div>
    </AuthShell>
  );
}
