import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { AuthField } from "./auth-field";
import { VerificationCodeInput } from "./verification-code-input";
import { useEmailVerificationForm } from "../hooks/use-email-verification-form";

interface EmailVerificationFormProps {
  email: string;
  password?: string;
  onLogin: (email: string, notice?: string) => void;
}

/**
 * 呈现真实发码状态，不把邮箱未验证错误视为已发邮件。
 * @param props 验证邮箱、可选登录密码和返回入口。
 * @returns 邮箱验证表单。
 */
export function EmailVerificationForm({
  email,
  password,
  onLogin,
}: EmailVerificationFormProps): ReactElement {
  const form = useEmailVerificationForm(email, password, onLogin);

  return (
    <form noValidate onSubmit={form.submit} className="flex flex-col gap-4" aria-busy={form.busy}>
      <p className="auth-notice" role="status">
        {form.delivery.busy ? "正在请求发送验证码…"
          : form.delivery.requested ? "已请求发送，请查收邮箱（含垃圾箱）。"
            : "尚未确认发送，请点击下方按钮获取验证码。"}
      </p>
      <AuthField id="verify-code" label="6 位验证码" error={form.error}>
        <VerificationCodeInput
          id="verify-code"
          value={form.code}
          error={form.error}
          disabled={form.fieldsDisabled}
          onChange={form.changeCode}
        />
      </AuthField>
      <Button
        variant="primary"
        className="h-12 w-full"
        size="lg"
        type="submit"
        loading={form.isSubmitting}
        disabled={form.fieldsDisabled}
      >
        {form.isSubmitting ? "验证中…" : password ? "验证并登录" : "验证邮箱"}
      </Button>
      <Button
        variant="ghost"
        className="min-h-11 w-full"
        loading={form.delivery.busy}
        disabled={form.resendDisabled}
        onClick={() => void form.delivery.request()}
      >
        {form.delivery.remaining > 0 ? `重新发送验证码 (${form.delivery.remaining}s)`
          : form.delivery.requested ? "重新发送验证码" : "发送验证码"}
      </Button>
      <Button
        variant="link"
        className="min-h-11 w-full"
        disabled={form.busy}
        onClick={() => onLogin(email)}
      >
        返回登录
      </Button>
    </form>
  );
}
