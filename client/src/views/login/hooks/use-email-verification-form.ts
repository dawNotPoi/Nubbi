import { useEffect, useState, type FormEvent, type Dispatch, type SetStateAction } from "react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/components/ui/toast";
import { resendVerificationCode, verifyEmailWithCode } from "@/lib/auth/auth-actions";
import { getAuthErrorText } from "../model/auth-error";
import { useAuthTask } from "./use-auth-task";
import { useVerificationCode } from "./use-verification-code";

/** 邮箱验证表单的状态与动作。 */
interface EmailVerificationFormModel {
  code: string;
  setCode: Dispatch<SetStateAction<string>>;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  verified: boolean;
  delivery: ReturnType<typeof useVerificationCode>;
  submit: (event: FormEvent) => Promise<void>;
  busy: boolean;
}

/**
 * 进入验证步骤时显式发码，验证成功后按原意图继续登录。
 * @param email 待验证邮箱。
 * @param password 登录意图暂存的密码，仅保留在当前步骤内存。
 * @param onLogin 返回登录表单并携带提示。
 * @returns 验证字段与操作状态。
 */
export function useEmailVerificationForm(email: string, password: string | undefined, onLogin: (email: string, notice?: string) => void): EmailVerificationFormModel {
  const auth = useAuth();
  const task = useAuthTask();
  const delivery = useVerificationCode(email, "verify", resendVerificationCode);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);
  const request = delivery.request;
  useEffect(() => { void request(); }, [request]);

  /**
   * 验证和后续登录分别确认，验证码已消费后不重复验证。
   * @param event 表单提交事件。
   * @returns 验证处理结束。
   */
  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (auth.loading || delivery.busy) return;
    if (!/^\d{6}$/.test(code)) { setError("请输入 6 位数字验证码"); return; }
    await task.run(async isCurrent => {
      const result = await verifyEmailWithCode(email, code);
      if (!isCurrent()) return;
      if (!result.success) {
        toast.error(getAuthErrorText(result.error, "邮箱验证失败，请稍后重试。"));
        return;
      }
      setVerified(true);
      if (password) {
        const loginResult = await auth.login(email, password);
        if (!isCurrent()) return;
        if (loginResult.success) { toast.success("邮箱验证成功，已为你登录。"); return; }
      }
      onLogin(email, password ? "邮箱验证成功，自动登录未完成，请继续登录。" : "邮箱验证成功，请登录。");
    });
  };
  return { code, setCode, error, setError, verified, delivery, submit, busy: task.busy || auth.loading };
}
