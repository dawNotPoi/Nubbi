import { ArrowRight } from "lucide-react";
import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { AuthField } from "./auth-field";
import { useLoginForm } from "../hooks/use-login-form";
import { SocialLoginButtons } from "./social-login-buttons";

interface LoginFormProps {
  email: string;
  notice?: string;
  callbackURL: string;
  onVerify: (email: string, password: string) => void;
  onForgot: (email: string) => void;
  onRegister: () => void;
}

/**
 * 呈现已有品牌风格的邮箱及第三方登录表单。
 * @param props 保留的邮箱、提示、回跳与流程切换。
 * @returns 登录表单。
 */
export function LoginForm({
  email,
  notice,
  callbackURL,
  onVerify,
  onForgot,
  onRegister,
}: LoginFormProps): ReactElement {
  const form = useLoginForm(email, callbackURL, onVerify);

  return (
    <>
      {notice ? <p className="auth-notice" role="status">{notice}</p> : null}
      <form onSubmit={form.submit} className="auth-login-form" noValidate aria-busy={form.busy}>
        <SocialLoginButtons
          disabled={form.busy}
          pendingProvider={form.provider}
          onLogin={form.social}
        />
        <div className="auth-login-divider">
          <Separator className="flex-1" />
          <span>或使用邮箱登录</span>
          <Separator className="flex-1" />
        </div>
        <div className="auth-login-fields">
          <AuthField id="login-email" label="邮箱" error={form.errors.email}>
            <Input
              className="h-12"
              id="login-email"
              name="email"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              autoComplete="email"
              disabled={form.busy}
              value={form.email}
              aria-invalid={!!form.errors.email}
              aria-describedby={form.errors.email ? "login-email-error" : undefined}
              placeholder="你的邮箱地址"
              onChange={event => form.changeEmail(event.target.value)}
            />
          </AuthField>
          <div className="auth-field">
            <div className="auth-password-label">
              <Label htmlFor="login-password">密码</Label>
              <Button
                variant="link"
                className="auth-forgot-link"
                type="button"
                disabled={form.busy}
                onClick={() => onForgot(form.email.trim())}
              >
                忘记密码？
              </Button>
            </div>
            <PasswordInput
              className="h-12"
              id="login-password"
              name="password"
              autoComplete="current-password"
              enterKeyHint="go"
              disabled={form.busy}
              value={form.password}
              placeholder="请输入密码"
              aria-invalid={!!form.errors.password}
              aria-describedby={form.errors.password ? "login-password-error" : undefined}
              onChange={event => form.changePassword(event.target.value)}
            />
            {form.errors.password ? (
              <p id="login-password-error" className="auth-field-error" role="alert">
                {form.errors.password}
              </p>
            ) : null}
          </div>
          <Button
            variant="primary"
            className="auth-login-submit h-12"
            size="lg"
            type="submit"
            disabled={form.submitDisabled}
            loading={form.isSubmitting}
          >
            {form.operation === "signOutFailed" ? "重试退出"
              : form.operation === "signingOut" ? "正在退出…"
                : form.isSubmitting ? form.operation === "redirecting" ? "正在进入…" : "正在登录…"
                  : "登录并继续"}
            {!form.isSubmitting ? <ArrowRight aria-hidden="true" /> : null}
          </Button>
        </div>
      </form>
      <div className="auth-card-footer flex items-center justify-center gap-1 text-sm text-text-muted">
        第一次来？
        <Button
          variant="link"
          className="px-1 font-medium"
          disabled={form.busy}
          onClick={onRegister}
        >
          创建账号
        </Button>
      </div>
    </>
  );
}
