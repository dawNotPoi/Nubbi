import type { ChangeEvent, ReactElement } from "react";
import { Input, type InputProps } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";
import { AuthField } from "./auth-field";
import { VerificationCodeInput } from "./verification-code-input";
import { usePasswordResetForm, type ResetFields } from "../hooks/use-password-reset-form";

interface PasswordResetFormProps {
  initialEmail?: string;
  initialCode?: string;
  allowSend?: boolean;
  onDone: (email: string) => void;
  onBack?: (email: string) => void;
}

/**
 * 为登录页找回和邮件独立重置共用字段及提交逻辑。
 * @param props 初始邮箱、验证码、发码可见性与完成回调。
 * @returns 密码重置表单。
 */
export function PasswordResetForm({
  initialEmail,
  initialCode,
  allowSend = true,
  onDone,
  onBack,
}: PasswordResetFormProps): ReactElement {
  const form = usePasswordResetForm({ email: initialEmail, code: initialCode }, onDone);

  /**
   * 保持两处入口的字段错误与可访问标识一致。
   * @param field 当前字段。
   * @returns 共享输入属性。
   */
  const inputProps = (field: keyof ResetFields): InputProps => ({
    id: `reset-${field}`,
    value: form.fields[field],
    disabled: form.busy,
    "aria-invalid": !!form.errors[field],
    "aria-describedby": form.errors[field] ? `reset-${field}-error` : undefined,
    onChange: (event: ChangeEvent<HTMLInputElement>) => form.change(field, event.target.value),
  });

  return (
    <form noValidate onSubmit={form.submit} className="flex flex-col gap-4" aria-busy={form.busy}>
      <AuthField id="reset-email" label="账号邮箱" error={form.errors.email}>
        <Input
          {...inputProps("email")}
          className="h-12"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="请输入注册邮箱"
        />
      </AuthField>
      <AuthField id="reset-code" label="验证码" error={form.errors.code}>
        <VerificationCodeInput
          id="reset-code"
          value={form.fields.code}
          onChange={value => form.change("code", value)}
          error={form.errors.code}
          disabled={form.busy}
          send={allowSend ? {
            busy: form.code.busy,
            remaining: form.code.remaining,
            onClick: () => void form.send(),
          } : undefined}
        />
      </AuthField>
      <AuthField id="reset-password" label="新密码" error={form.errors.password}>
        <PasswordInput
          {...inputProps("password")}
          className="h-12"
          name="new-password"
          autoComplete="new-password"
          placeholder="至少 8 位"
        />
      </AuthField>
      <AuthField id="reset-confirmation" label="确认新密码" error={form.errors.confirmation}>
        <PasswordInput
          {...inputProps("confirmation")}
          className="h-12"
          name="confirm-password"
          autoComplete="new-password"
          placeholder="请再次输入新密码"
        />
      </AuthField>
      {allowSend ? (
        <p className="auth-notice" role="status">
          {form.code.requested ? "已请求发送，请查收邮箱中的 6 位验证码。"
            : "输入邮箱获取验证码，再设置新的登录密码。"}
        </p>
      ) : null}
      <Button
        className="h-12 w-full"
        variant="primary"
        size="lg"
        type="submit"
        disabled={form.busy}
        loading={form.isSubmitting}
      >
        {form.isSubmitting ? "重置中…" : "重置密码"}
      </Button>
      {onBack ? (
        <Button
          variant="link"
          className="min-h-11 w-full"
          disabled={form.busy}
          onClick={() => onBack(form.fields.email.trim())}
        >
          返回登录
        </Button>
      ) : null}
    </form>
  );
}
