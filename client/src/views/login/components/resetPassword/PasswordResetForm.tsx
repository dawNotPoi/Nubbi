import { useState, type SubmitEvent, type ReactElement } from "react";
import { AuthField, EmailVerificationFields } from "../shared/AuthFields";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";
import { requestPasswordReset, resetPasswordWithCode } from "@/lib/auth/auth-actions";
import { validateAuthEmail, validateNewPassword } from "../../model/formValidation";
import { getAuthErrorText } from "../../model/authError";
import { toast } from "@/components/ui/toast";
import { useAuthTask } from "../../hooks/useAuthTask";
import { useVerificationCode } from "../../hooks/useVerificationCode";

interface PasswordResetFormProps {
  onDone: () => void;
  onBack: () => void;
}

/**
 * 在同一屏完成邮箱验证与新密码填写，不随视口切换步骤。
 * @param props 完成回调和返回登录动作。
 * @returns 密码重置表单。
 */
export function PasswordResetForm({ onDone, onBack }: PasswordResetFormProps): ReactElement {
  const form = usePasswordResetForm(onDone);

  return (
    <>
      <form noValidate onSubmit={form.submit} className="auth-single-form" aria-busy={form.busy}>
        <EmailVerificationFields
          prefix="reset"
          email={form.fields.email}
          code={form.fields.code}
          errors={form.errors}
          disabled={form.isSubmitting}
          sending={form.code.busy}
          requested={form.code.requested}
          remaining={form.code.remaining}
          onEmailChange={(value) => form.change("email", value)}
          onCodeChange={(value) => form.change("code", value)}
          onSend={() => void form.send()}
        />
        <AuthField id="reset-password" label="新密码" error={form.errors.password} hint="密码至少 8 位">
          <PasswordInput
            id="reset-password"
            className="h-11"
            name="new-password"
            autoComplete="new-password"
            placeholder="请输入新密码"
            value={form.fields.password}
            disabled={form.isSubmitting}
            aria-invalid={!!form.errors.password}
            aria-describedby={form.errors.password ? "reset-password-error" : "reset-password-hint"}
            onChange={(event) => form.change("password", event.target.value)}
          />
        </AuthField>
        <Button
          className="h-11 w-full"
          variant="primary"
          size="lg"
          type="submit"
          disabled={form.busy}
          loading={form.isSubmitting}
        >
          {form.isSubmitting ? "重置中…" : "重置密码"}
        </Button>
      </form>
      <div className="auth-card-footer">
        <Button variant="link" disabled={form.isSubmitting} onClick={onBack}>
          返回登录
        </Button>
      </div>
    </>
  );
}

/** 密码重置表单的字段。 */
interface ResetFields {
  email: string;
  code: string;
  password: string;
}

/** 密码重置呈现层的统一契约。 */
interface PasswordResetFormModel {
  fields: ResetFields;
  errors: Partial<ResetFields>;
  change: (field: keyof ResetFields, value: string) => void;
  code: ReturnType<typeof useVerificationCode>;
  send: () => Promise<void>;
  submit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>;
  busy: boolean;
  isSubmitting: boolean;
}

/**
 * 统一密码重置校验、发码与提交，离开页面后不执行旧跳转。
 * @param onDone 密码明确重置成功后的回调。
 * @returns 字段、错误、发码与提交状态。
 */
function usePasswordResetForm(onDone: () => void): PasswordResetFormModel {
  const [fields, setFields] = useState<ResetFields>({
    email: "",
    code: "",
    password: "",
  });
  const [errors, setErrors] = useState<Partial<ResetFields>>({});
  const task = useAuthTask();
  const code = useVerificationCode(fields.email, "reset", requestPasswordReset);
  const busy = task.busy || code.busy;

  /**
   * 清除被修改字段的错误，变更邮箱后不沿用旧邮箱验证码。
   * @param field 字段名。
   * @param value 新字段值。
   * @returns 无返回值。
   */
  const change = (field: keyof ResetFields, value: string): void => {
    setFields((previous) => ({
      ...previous,
      [field]: value,
      ...(field === "email" ? { code: "" } : {}),
    }));
    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
      ...(field === "email" ? { code: undefined } : {}),
    }));
  };

  /**
   * @returns 校验邮箱后请求发送，发送结果由服务端确认。
   */
  const send = async (): Promise<void> => {
    const emailError = validateAuthEmail(fields.email);
    setErrors((previous) => ({ ...previous, email: emailError }));
    if (emailError) {
      document.getElementById("reset-email")?.focus();
      return;
    }
    if (!task.busy) await code.request();
  };

  /**
   * 只有明确成功才离开表单，不确定结果提示检查新密码是否生效。
   * @param event 表单提交事件。
   * @returns 提交结束。
   */
  const submit = async (event: SubmitEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (busy) return;
    const next = {
      password: validateNewPassword(fields.password),
      email: validateAuthEmail(fields.email),
      code: /^\d{6}$/.test(fields.code) ? "" : "请输入 6 位数字验证码",
    };
    setErrors(next);
    const invalidField = (["email", "code", "password"] as const).find((field) => next[field]);
    if (invalidField) {
      event.currentTarget.querySelector<HTMLInputElement>(`#reset-${invalidField}`)?.focus();
      return;
    }
    await task.run(async (isMounted) => {
      const result = await resetPasswordWithCode(fields.email.trim(), fields.code, fields.password);
      if (!isMounted()) return;
      if (result.success) {
        onDone();
      } else {
        toast.error(getAuthErrorText(result.error, "重置密码失败，请稍后重试。"));
      }
    });
  };

  return {
    fields,
    errors,
    change,
    code,
    send,
    submit,
    busy,
    isSubmitting: task.busy,
  };
}
