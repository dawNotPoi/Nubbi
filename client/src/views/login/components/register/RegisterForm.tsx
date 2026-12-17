import { useEffect, useRef, useState, type SubmitEvent, type ReactElement } from "react";
import { AuthField, EmailVerificationFields } from "../shared/AuthFields";
import { AuthFeedback } from "../shared/AuthFeedback";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { registerWithCode, sendRegisterCode } from "@/lib/auth/auth-actions";
import { toast } from "@/components/ui/toast";
import { getAuthErrorText } from "../../model/authError";
import { validateAuthEmail, validateNewPassword } from "../../model/formValidation";
import { useAuthTask } from "../../hooks/useAuthTask";
import { useVerificationCode } from "../../hooks/useVerificationCode";

interface RegisterFormProps {
  onBack: () => void;
  onRegistered: () => void;
  onVerify: (email: string) => void;
}

/**
 * 单步呈现邮箱验证与密码，保留注册结果不确定时的登录恢复入口。
 * @param props 返回登录、账号已创建和内部邮箱验证回调。
 * @returns 注册表单。
 */
export function RegisterForm({ onBack, onRegistered, onVerify }: RegisterFormProps): ReactElement {
  const form = useRegisterForm(onRegistered, onVerify);
  const resultHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (form.uncertain) resultHeading.current?.focus({ preventScroll: true });
  }, [form.uncertain]);

  if (form.uncertain) {
    return (
      <div className="auth-state-content">
        <h2 className="auth-state-title" tabIndex={-1} ref={resultHeading}>
          先确认账号是否已创建
        </h2>
        <AuthFeedback tone="warning">
          注册结果暂时无法确认。请先尝试登录，避免重复创建账号。
        </AuthFeedback>
        <p className="auth-state-description">
          请在登录页输入邮箱 <strong>{form.fields.email.trim()}</strong>。
        </p>
        <Button variant="primary" className="h-12 w-full" onClick={onBack}>
          前往登录
        </Button>
      </div>
    );
  }

  return (
    <>
      <form noValidate onSubmit={form.submit} className="auth-single-form" aria-busy={form.busy}>
        <EmailVerificationFields
          prefix="reg"
          email={form.fields.email}
          code={form.fields.code}
          errors={form.errors}
          disabled={form.fieldsDisabled}
          sending={form.sending}
          requested={form.code.requested}
          remaining={form.code.remaining}
          onEmailChange={(value) => form.change("email", value)}
          onCodeChange={(value) => form.change("code", value)}
          onSend={() => void form.send()}
        />
        <AuthField id="reg-password" label="密码" error={form.errors.password}>
          <PasswordInput
            id="reg-password"
            className="h-12"
            name="new-password"
            autoComplete="new-password"
            placeholder="至少 8 位"
            value={form.fields.password}
            disabled={form.fieldsDisabled}
            aria-invalid={!!form.errors.password}
            aria-describedby={form.errors.password ? "reg-password-error" : undefined}
            onChange={(event) => form.change("password", event.target.value)}
          />
        </AuthField>
        <Button
          className="h-12 w-full"
          variant="primary"
          size="lg"
          type="submit"
          disabled={form.busy || form.uncertain}
          loading={form.isSubmitting}
        >
          {form.isSubmitting ? "注册并登录中…" : "创建账号"}
        </Button>
      </form>
      <div className="auth-card-footer flex items-center justify-center gap-1 text-sm text-text-muted">
        已有账号？
        <Button
          variant="link"
          className="px-1 font-medium"
          disabled={form.isSubmitting}
          onClick={onBack}
        >
          返回登录
        </Button>
      </div>
    </>
  );
}

/** 注册字段值与同名错误。 */
interface RegisterFields {
  email: string;
  code: string;
  password: string;
}

/** 注册呈现层需要的字段与执行状态。 */
interface RegisterFormModel {
  fields: RegisterFields;
  errors: Partial<RegisterFields>;
  change: (field: keyof RegisterFields, value: string) => void;
  busy: boolean;
  sending: boolean;
  isSubmitting: boolean;
  fieldsDisabled: boolean;
  code: ReturnType<typeof useVerificationCode>;
  send: () => Promise<void>;
  submit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>;
  uncertain: boolean;
}

/**
 * 分别处理注册和自动登录结果，避免已创建账号被再次注册。
 * @param onRegistered 账号已创建但自动登录未完成时的回调。
 * @param onVerify 已注册未验证账号进入验证步骤。
 * @returns 注册状态、字段校验与请求入口。
 */
function useRegisterForm(
  onRegistered: () => void,
  onVerify: (email: string) => void,
): RegisterFormModel {
  const task = useAuthTask();
  const [fields, setFields] = useState<RegisterFields>({
    email: "",
    code: "",
    password: "",
  });
  const [errors, setErrors] = useState<Partial<RegisterFields>>({});
  const [uncertain, setUncertain] = useState(false);
  const [sending, setSending] = useState(false);
  const code = useVerificationCode(fields.email, "register", sendRegisterCode);
  const busy = task.busy || code.busy;
  // 发码沿用同一同步任务锁，但允许继续填写与验证码发送无关的字段。
  const isSubmitting = task.busy && !sending;
  const fieldsDisabled = isSubmitting || uncertain;

  /**
   * 更新单个字段并移除对应旧错误。
   * @param field 字段名。
   * @param value 用户输入。
   * @returns 无返回值。
   */
  const change = (field: keyof RegisterFields, value: string): void => {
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
   * @returns 校验邮箱后发码；晚到结果不切换已离开的步骤。
   */
  const send = async (): Promise<void> => {
    if (busy || uncertain) return;
    const emailError = validateAuthEmail(fields.email);
    setErrors((previous) => ({ ...previous, email: emailError }));
    if (emailError) return;
    await task.run(async (isMounted) => {
      setSending(true);
      try {
        const result = await code.request({ silentFailure: true });
        if (!isMounted() || !result) return;

        if (result.data?.emailRegistered && result.data.emailVerified === false) {
          onVerify(fields.email.trim());
        } else if (!result.success && !result.data?.remainingSeconds) {
          toast.error(getAuthErrorText(result.error, "验证码发送失败，请稍后重试。"));
        }
      } finally {
        if (isMounted()) setSending(false);
      }
    });
  };

  /**
   * 校验注册字段，账号已创建但未登录时交由页面处理结果。
   * @param event 注册提交事件。
   * @returns 注册处理结束。
   */
  const submit = async (event: SubmitEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (busy || uncertain) return;
    const next: Partial<RegisterFields> = {
      password: validateNewPassword(fields.password),
      email: validateAuthEmail(fields.email),
      code: /^\d{6}$/.test(fields.code) ? "" : "请输入 6 位数字验证码",
    };
    setErrors(next);
    const invalidField = (["email", "code", "password"] as const).find((field) => next[field]);
    if (invalidField) {
      event.currentTarget.querySelector<HTMLInputElement>(`#reg-${invalidField}`)?.focus();
      return;
    }
    await task.run(async (isMounted) => {
      const result = await registerWithCode({
        email: fields.email.trim(),
        password: fields.password,
        code: fields.code,
      });
      if (!isMounted()) return;

      if (result.status === "authenticated") {
        toast.success("注册成功，正在进入。");
      } else if (result.status === "registered") {
        onRegistered();
      } else if (result.status === "uncertain") {
        setUncertain(true);
      } else {
        toast.error(getAuthErrorText(result.error, "注册失败，请稍后重试。"));
      }
    });
  };

  return {
    fields,
    errors,
    change,
    busy,
    sending,
    isSubmitting,
    fieldsDisabled,
    code,
    send,
    submit,
    uncertain,
  };
}
