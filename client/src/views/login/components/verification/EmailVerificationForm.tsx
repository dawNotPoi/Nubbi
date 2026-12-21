import { useEffect, useState, type SubmitEvent, type ReactElement } from "react";
import { AuthField, VerificationCodeInput } from "../shared/AuthFields";
import { AuthFeedback } from "../shared/AuthFeedback";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { resendVerificationCode, verifyEmailWithCode } from "@/lib/auth/auth-actions";
import { getAuthErrorText } from "../../model/authError";
import { useAuthTask } from "../../hooks/useAuthTask";
import { useVerificationCode } from "../../hooks/useVerificationCode";

interface EmailVerificationFormProps {
  email: string;
  onBack: () => void;
  onVerified: () => void;
}

/**
 * 呈现真实发码状态，不把邮箱未验证错误视为已发邮件。
 * @param props 验证邮箱、返回入口和验证成功回调。
 * @returns 邮箱验证表单。
 */
export function EmailVerificationForm({
  email,
  onBack,
  onVerified,
}: EmailVerificationFormProps): ReactElement {
  const form = useEmailVerificationForm(email, onVerified);

  return (
    <>
      <form noValidate onSubmit={form.submit} className="auth-single-form" aria-busy={form.busy}>
        <AuthFeedback>
          {form.delivery.busy
            ? "正在请求发送验证码…"
            : form.delivery.requested
              ? "已请求发送，请查收邮箱（含垃圾箱）。"
              : "尚未确认发送，请点击下方按钮获取验证码。"}
        </AuthFeedback>
        <AuthField id="verify-code" label="6 位验证码" error={form.error}>
          <VerificationCodeInput
            id="verify-code"
            value={form.code}
            error={form.error}
            disabled={form.fieldsDisabled}
            onChange={form.changeCode}
            send={{
              busy: form.delivery.busy,
              remaining: form.delivery.remaining,
              onClick: () => {
                void form.delivery.request();
              },
            }}
          />
        </AuthField>
        <Button
          variant="primary"
          className="h-11 w-full"
          size="lg"
          type="submit"
          loading={form.isSubmitting}
          disabled={form.busy || form.fieldsDisabled}
        >
          {form.isSubmitting ? "验证中…" : "验证邮箱"}
        </Button>
      </form>
      <div className="auth-card-footer flex justify-center">
        <Button
          variant="link"
          className="min-h-11 w-full"
          disabled={form.isSubmitting}
          onClick={onBack}
        >
          返回登录
        </Button>
      </div>
    </>
  );
}

/** 邮箱验证表单的状态与动作。 */
interface EmailVerificationFormModel {
  code: string;
  changeCode: (value: string) => void;
  error: string;
  delivery: ReturnType<typeof useVerificationCode>;
  submit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>;
  busy: boolean;
  isSubmitting: boolean;
  fieldsDisabled: boolean;
}

/**
 * 为已有未验证账号显式发码，验证成功后返回登录。
 * @param email 待验证邮箱。
 * @param onVerified 邮箱明确验证成功后的回调。
 * @returns 验证字段与操作状态。
 */
function useEmailVerificationForm(
  email: string,
  onVerified: () => void,
): EmailVerificationFormModel {
  const task = useAuthTask();
  const delivery = useVerificationCode(email, "verify", resendVerificationCode);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);
  const isSubmitting = task.busy;
  const busy = isSubmitting || delivery.busy;
  const fieldsDisabled = isSubmitting || verified;
  const request = delivery.request;

  useEffect(() => {
    void request();
  }, [request]);

  /**
   * 修改验证码时同步清除校验错误，组件只绑定字段动作。
   * @param value 新验证码。
   * @returns 无返回值。
   */
  const changeCode = (value: string): void => {
    setCode(value);
    setError("");
  };

  /**
   * 验证成功后返回登录，验证码已消费后不重复验证。
   * @param event 表单提交事件。
   * @returns 验证处理结束。
   */
  const submit = async (event: SubmitEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (delivery.busy) return;
    if (!/^\d{6}$/.test(code)) {
      setError("请输入 6 位数字验证码");
      event.currentTarget.querySelector<HTMLInputElement>("#verify-code")?.focus();
      return;
    }
    await task.run(async (isMounted) => {
      const result = await verifyEmailWithCode(email, code);
      if (!isMounted()) return;
      if (!result.success) {
        toast.error(getAuthErrorText(result.error, "邮箱验证失败，请稍后重试。"));
        return;
      }
      setVerified(true);
      onVerified();
    });
  };

  return {
    code,
    changeCode,
    error,
    delivery,
    submit,
    busy,
    isSubmitting,
    fieldsDisabled,
  };
}
