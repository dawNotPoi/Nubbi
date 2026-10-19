import type { ReactElement } from "react";
import { AuthShell } from "./components/auth-shell";
import { AuthCardHeader } from "./components/auth-card-header";
import { AuthSessionNotice } from "./components/auth-session-notice";
import { EmailVerificationForm } from "./components/email-verification-form";
import { LoginForm } from "./components/login-form";
import { PasswordResetForm } from "./components/password-reset-form";
import { RegisterForm } from "./components/register-form";
import { useLoginPage } from "./hooks/use-login-page";

/**
 * 组合内部布局与认证步骤，流程与副作用由页面私有 Hook 持有。
 * @returns 登录路由中的认证内容。
 */
export function LoginPage(): ReactElement {
  const {
    step,
    title,
    description,
    callbackURL,
    formRef,
    sessionUnavailable,
    refreshingSession,
    retrySession,
    handleKeyDown,
    showLogin,
    showRegister,
    showVerification,
    showPasswordReset,
    completePasswordReset,
  } = useLoginPage();

  return (
    <AuthShell>
      <div className="auth-form" ref={formRef} onKeyDown={handleKeyDown}>
        {sessionUnavailable ? (
          <AuthSessionNotice loading={refreshingSession} onRetry={retrySession} />
        ) : null}
        <AuthCardHeader title={title} description={description} />
        <div className="auth-card-body">
          {step.kind === "login" ? (
            <LoginForm
              email={step.email}
              notice={step.notice}
              callbackURL={callbackURL}
              onVerify={showVerification}
              onForgot={showPasswordReset}
              onRegister={showRegister}
            />
          ) : step.kind === "register" ? (
            <RegisterForm onLogin={showLogin} onVerify={showVerification} />
          ) : step.kind === "verify" ? (
            <EmailVerificationForm email={step.email} password={step.password} onLogin={showLogin} />
          ) : (
            <PasswordResetForm
              initialEmail={step.email}
              onBack={showLogin}
              onDone={completePasswordReset}
            />
          )}
        </div>
      </div>
    </AuthShell>
  );
}
