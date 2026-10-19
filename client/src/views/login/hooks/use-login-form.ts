import { useState, type FormEvent, type Dispatch, type SetStateAction } from "react";
import type { AuthOperation } from "@/lib/auth/types";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/components/ui/toast";
import { getAuthErrorText } from "../model/auth-error";
import { validateAuthEmail } from "../model/form-validation";
import { useAuthTask } from "./use-auth-task";

/** 邮箱登录的字段错误。 */
type LoginErrors = { email?: string; password?: string };
/** 登录表单提供给呈现层的状态与动作。 */
interface LoginFormModel {
  email: string;
  password: string;
  errors: LoginErrors;
  provider: "google" | "github" | null;
  busy: boolean;
  operation: AuthOperation;
  setEmail: Dispatch<SetStateAction<string>>;
  setPassword: Dispatch<SetStateAction<string>>;
  setErrors: Dispatch<SetStateAction<LoginErrors>>;
  submit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  social: (provider: "google" | "github") => Promise<void>;
}

/**
 * 管理邮箱和第三方登录的互斥请求与字段反馈。
 * @param initialEmail 上一步保留的邮箱。
 * @param callbackURL 已校验的 OAuth 成功回跳。
 * @param onVerify 未验证邮箱的下一步。
 * @returns 登录表单状态与提交入口。
 */
export function useLoginForm(initialEmail: string, callbackURL: string, onVerify: (email: string, password: string) => void): LoginFormModel {
  const auth = useAuth();
  const task = useAuthTask();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<LoginErrors>({});
  const [provider, setProvider] = useState<"google" | "github" | null>(null);
  const busy = auth.loading || task.busy;

  /**
   * 校验后交给唯一协调器登录，未验证时转入显式发码步骤。
   * @param event 表单提交事件。
   * @returns 提交处理结束。
   */
  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (auth.operation === "signOutFailed") { await auth.logout(); return; }
    if (auth.loading) return;
    const next = { email: validateAuthEmail(email, false), password: password ? "" : "请输入密码" };
    setErrors(next);
    if (next.email || next.password) {
      const input = event.currentTarget.elements.namedItem(next.email ? "email" : "password");
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }
    await task.run(async isCurrent => {
      const result = await auth.login(email.trim(), password);
      if (!isCurrent()) return;
      if (result.success) toast.success("登录成功，正在进入。");
      else if (result.error?.code === "EMAIL_NOT_VERIFIED") onVerify(email.trim(), password);
      else toast.error(getAuthErrorText(result.error, "登录失败，请稍后重试。"));
    });
  };

  /**
   * 同步锁定邮箱及第三方入口，取消授权时静默恢复。
   * @param nextProvider 用户选择的认证渠道。
   * @returns 第三方流程结束。
   */
  const social = async (nextProvider: "google" | "github"): Promise<void> => {
    if (auth.loading) return;
    await task.run(async isCurrent => {
      setProvider(nextProvider);
      try {
        const start = nextProvider === "google" ? auth.loginWithGoogle : auth.loginWithGitHub;
        const result = await start(callbackURL);
        if (isCurrent() && !result.success && result.error?.code !== "OAUTH_CANCELLED") {
          toast.error(getAuthErrorText(result.error, "第三方登录暂不可用，请稍后重试。"));
        }
      } catch {
        if (isCurrent()) toast.error("第三方登录暂不可用，请稍后重试。");
      } finally {
        if (isCurrent()) setProvider(null);
      }
    });
  };
  return { email, setEmail, password, setPassword, errors, setErrors, provider, busy, operation: auth.operation, submit, social };
}
