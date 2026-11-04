import type { ChangeEvent, ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { Input, type InputProps } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthField } from "./auth-field";
import { VerificationCodeInput } from "./verification-code-input";
import { useRegisterForm, type RegisterFields } from "../hooks/use-register-form";

interface RegisterFormProps {
  onLogin: (email: string, notice?: string) => void;
  onVerify: (email: string) => void;
}

/**
 * 呈现注册字段与结果不确定时的登录恢复入口。
 * @param props 登录与邮箱验证切换回调。
 * @returns 注册表单。
 */
export function RegisterForm({ onLogin, onVerify }: RegisterFormProps): ReactElement {
  const form = useRegisterForm(onLogin, onVerify);

  /**
   * 为共享输入提供同一套可访问错误标识。
   * @param field 注册字段名。
   * @returns 输入属性。
   */
  const inputProps = (field: keyof RegisterFields): InputProps => ({
    id: `reg-${field}`,
    value: form.fields[field],
    disabled: form.fieldsDisabled,
    "aria-invalid": !!form.errors[field],
    "aria-describedby": form.errors[field] ? `reg-${field}-error` : undefined,
    onChange: (event: ChangeEvent<HTMLInputElement>) => form.change(field, event.target.value),
  });

  return (
    <>
      {form.uncertain ? (
        <p className="auth-notice" role="status">
          注册结果暂时无法确认，请先尝试登录，避免重复注册。
        </p>
      ) : null}
      <form noValidate onSubmit={form.submit} className="flex flex-col gap-4" aria-busy={form.busy}>
        <AuthField id="reg-username" label="用户名" error={form.errors.username}>
          <Input
            {...inputProps("username")}
            className="h-12"
            name="username"
            autoComplete="username"
            placeholder="3-20 位字母、数字或下划线"
          />
        </AuthField>
        <AuthField id="reg-email" label="邮箱" error={form.errors.email}>
          <Input
            {...inputProps("email")}
            className="h-12"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="请输入邮箱"
          />
        </AuthField>
        <AuthField id="reg-code" label="验证码" error={form.errors.code}>
          <VerificationCodeInput
            id="reg-code"
            value={form.fields.code}
            onChange={value => form.change("code", value)}
            error={form.errors.code}
            disabled={form.fieldsDisabled}
            send={{
              busy: form.code.busy,
              remaining: form.code.remaining,
              onClick: () => void form.send(),
            }}
          />
        </AuthField>
        <AuthField id="reg-password" label="密码" error={form.errors.password}>
          <PasswordInput
            {...inputProps("password")}
            className="h-12"
            name="new-password"
            autoComplete="new-password"
            placeholder="至少 8 位"
          />
        </AuthField>
        <AuthField id="reg-confirmation" label="确认密码" error={form.errors.confirmation}>
          <PasswordInput
            {...inputProps("confirmation")}
            className="h-12"
            name="confirm-password"
            autoComplete="new-password"
            placeholder="请再次输入密码"
          />
        </AuthField>
        <Button
          className="h-12"
          variant="primary"
          size="lg"
          type="submit"
          disabled={form.fieldsDisabled}
          loading={form.isSubmitting}
        >
          {form.isSubmitting ? "注册并登录中…" : "注册"}
        </Button>
      </form>
      <div className="auth-card-footer flex items-center justify-center gap-1 text-sm text-text-muted">
        已有账号？
        <Button
          variant="link"
          className="px-1 font-medium"
          disabled={form.busy}
          onClick={() => onLogin(form.fields.email.trim())}
        >
          返回登录
        </Button>
      </div>
    </>
  );
}
