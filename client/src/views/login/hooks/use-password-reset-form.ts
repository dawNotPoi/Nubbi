import { useState, type FormEvent } from "react";
import { requestPasswordReset, resetPasswordWithCode } from "@/lib/auth/auth-actions";
import { validateAuthEmail, validateNewPassword } from "../model/form-validation";
import { getAuthErrorText } from "../model/auth-error";
import { toast } from "@/components/ui/toast";
import { useAuthTask } from "./use-auth-task";
import { useVerificationCode } from "./use-verification-code";

/** 两处密码重置入口共用的字段。 */
export interface ResetFields {
  email: string;
  code: string;
  password: string;
  confirmation: string;
}

/** 密码重置呈现层的统一契约。 */
interface PasswordResetFormModel {
  fields: ResetFields;
  errors: Partial<ResetFields>;
  change: (field: keyof ResetFields, value: string) => void;
  code: ReturnType<typeof useVerificationCode>;
  send: () => Promise<void>;
  submit: (event: FormEvent) => Promise<void>;
  busy: boolean;
  isSubmitting: boolean;
}

/**
 * 统一密码重置校验、发码与提交，离开页面后不执行旧跳转。
 * @param initial 邮件参数或登录表单预填值。
 * @param onDone 密码明确重置成功后的回调。
 * @returns 字段、错误、发码与提交状态。
 */
export function usePasswordResetForm(
  initial: { email?: string; code?: string },
  onDone: (email: string) => void,
): PasswordResetFormModel {
  const [fields, setFields] = useState<ResetFields>({
    email: initial.email ?? "",
    code: initial.code ?? "",
    password: "",
    confirmation: "",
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
    setFields(previous => ({
      ...previous,
      [field]: value,
      ...(field === "email" ? { code: "" } : {}),
    }));
    setErrors(previous => ({ ...previous, [field]: undefined }));
  };

  /** @returns 校验邮箱后请求发送，发送结果由服务端确认。 */
  const send = async (): Promise<void> => {
    const emailError = validateAuthEmail(fields.email);
    setErrors(previous => ({ ...previous, email: emailError }));
    if (!emailError && !task.busy) await code.request();
  };

  /**
   * 只有明确成功才离开表单，不确定结果提示检查新密码是否生效。
   * @param event 表单提交事件。
   * @returns 提交结束。
   */
  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (code.busy) return;
    const next = {
      ...validateNewPassword(fields.password, fields.confirmation),
      email: validateAuthEmail(fields.email),
      code: /^\d{6}$/.test(fields.code) ? "" : "请输入 6 位数字验证码",
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    await task.run(async isMounted => {
      const result = await resetPasswordWithCode(
        fields.email.trim(),
        fields.code,
        fields.password,
      );
      if (!isMounted()) return;
      if (result.success) {
        toast.success("密码重置成功，请使用新密码登录。");
        onDone(fields.email.trim());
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
