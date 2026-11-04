import { useState, type FormEvent } from "react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/components/ui/toast";
import { sendRegisterCode } from "@/lib/auth/auth-actions";
import { getAuthErrorText } from "../model/auth-error";
import { validateAuthEmail, validateNewPassword } from "../model/form-validation";
import { useAuthTask } from "./use-auth-task";
import { useVerificationCode } from "./use-verification-code";

/** 注册字段值与同名错误。 */
export interface RegisterFields {
  username: string;
  email: string;
  code: string;
  password: string;
  confirmation: string;
}

/** 注册呈现层需要的字段与执行状态。 */
interface RegisterFormModel {
  fields: RegisterFields;
  errors: Partial<RegisterFields>;
  change: (field: keyof RegisterFields, value: string) => void;
  busy: boolean;
  isSubmitting: boolean;
  fieldsDisabled: boolean;
  code: ReturnType<typeof useVerificationCode>;
  send: () => Promise<void>;
  submit: (event: FormEvent) => Promise<void>;
  uncertain: boolean;
}

/**
 * 分别处理注册和自动登录结果，避免已创建账号被再次注册。
 * @param onLogin 返回登录页并保留邮箱与提示。
 * @param onVerify 已注册未验证账号进入验证步骤。
 * @returns 注册状态、字段校验与请求入口。
 */
export function useRegisterForm(
  onLogin: (email: string, notice?: string) => void,
  onVerify: (email: string) => void,
): RegisterFormModel {
  const auth = useAuth();
  const task = useAuthTask();
  const [fields, setFields] = useState<RegisterFields>({
    username: "",
    email: "",
    code: "",
    password: "",
    confirmation: "",
  });
  const [errors, setErrors] = useState<Partial<RegisterFields>>({});
  const [uncertain, setUncertain] = useState(false);
  const code = useVerificationCode(fields.email, "register", sendRegisterCode);
  const busy = task.busy || auth.loading || code.busy;
  const fieldsDisabled = busy || uncertain;
  // 发码也占用表单任务锁，但只在真正提交注册时显示提交中。
  const isSubmitting = (task.busy || auth.loading) && !code.busy;

  /**
   * 更新单个字段并移除对应旧错误。
   * @param field 字段名。
   * @param value 用户输入。
   * @returns 无返回值。
   */
  const change = (field: keyof RegisterFields, value: string): void => {
    setFields(previous => ({
      ...previous,
      [field]: value,
      ...(field === "email" ? { code: "" } : {}),
    }));
    setErrors(previous => ({ ...previous, [field]: undefined }));
  };

  /** @returns 校验邮箱后发码；晚到结果不切换已离开的步骤。 */
  const send = async (): Promise<void> => {
    const emailError = validateAuthEmail(fields.email);
    setErrors(previous => ({ ...previous, email: emailError }));
    if (emailError) return;
    await task.run(async isMounted => {
      const result = await code.request({ silentFailure: true });
      if (!isMounted() || !result) return;

      if (result.data?.emailRegistered && result.data.emailVerified === false) {
        onVerify(fields.email.trim());
      } else if (!result.success && !result.data?.remainingSeconds) {
        toast.error(getAuthErrorText(result.error, "验证码发送失败，请稍后重试。"));
      }
    });
  };

  /**
   * 校验注册字段，账号已创建时保留邮箱回到登录。
   * @param event 注册提交事件。
   * @returns 注册处理结束。
   */
  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (fieldsDisabled) return;
    const next: Partial<RegisterFields> = {
      ...validateNewPassword(fields.password, fields.confirmation),
      username: /^[a-zA-Z0-9_]{3,20}$/.test(fields.username.trim())
        ? ""
        : "用户名需为 3-20 位字母、数字或下划线",
      email: validateAuthEmail(fields.email),
      code: /^\d{6}$/.test(fields.code) ? "" : "请输入 6 位数字验证码",
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    await task.run(async isMounted => {
      const result = await auth.register(
        fields.email.trim(),
        fields.password,
        fields.username.trim(),
        fields.code,
      );
      if (!isMounted()) return;

      if (result.status === "authenticated") {
        toast.success("注册成功，正在进入。");
      } else if (result.status === "registered") {
        onLogin(fields.email.trim(), "账号已创建，自动登录未完成，请继续登录。");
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
    isSubmitting,
    fieldsDisabled,
    code,
    send,
    submit,
    uncertain,
  };
}
