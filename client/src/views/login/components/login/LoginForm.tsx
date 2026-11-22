import { useState, type SubmitEvent, type ReactElement } from "react";
import { useSearchParams } from "react-router-dom";
import { resolveAuthSource } from "@/utils/auth";
import { AuthField } from "../shared/AuthFields";
import { ArrowRight } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { FiGithub } from "react-icons/fi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { signInWithEmail, signInWithGoogle, signInWithGitHub } from "@/lib/auth/auth-actions";
import type { AuthActionResult } from "@/lib/auth/auth-actions";
import { toast } from "@/components/ui/toast";
import { getAuthErrorText } from "../../model/authError";
import { validateAuthEmail } from "../../model/formValidation";
import { authText } from "../../model/authText";

interface LoginFormProps {
  onResetPassword: () => void;
  onRegister: () => void;
}

/**
 * 呈现已有品牌风格的邮箱及第三方登录表单。
 * @param props 页面切换动作。
 * @returns 登录表单。
 */
export function LoginForm({
  onResetPassword,
  onRegister,
}: LoginFormProps): ReactElement {
  const form = useLoginForm();

  return (
    <>
      <form
        onSubmit={form.submit}
        className="auth-login-form"
        noValidate
        aria-busy={form.busy}
        aria-describedby={form.submitError ? "login-submit-error" : undefined}
      >
        <SocialLoginButtons
          disabled={form.busy}
          pendingProvider={form.provider}
          onSignIn={form.social}
        />
        <div className="auth-login-divider">
          <Separator className="flex-1" />
          <span>{authText.login.emailDivider}</span>
          <Separator className="flex-1" />
        </div>
        <div className="auth-login-fields">
          <AuthField id="login-email" label={authText.login.emailLabel} error={form.errors.email}>
            <Input
              className="h-12"
              id="login-email"
              name="email"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              autoComplete="email"
              disabled={form.busy}
              value={form.email}
              aria-invalid={!!form.errors.email}
              aria-describedby={form.errors.email ? "login-email-error" : undefined}
              placeholder={authText.login.emailPlaceholder}
              onChange={event => form.changeEmail(event.target.value)}
            />
          </AuthField>
          <div className="auth-field">
            <div className="auth-password-label">
              <Label htmlFor="login-password">{authText.login.passwordLabel}</Label>
              <Button
                variant="link"
                className="auth-forgot-link"
                type="button"
                disabled={form.busy}
                onClick={onResetPassword}
              >
                {authText.login.resetPassword}
              </Button>
            </div>
            <PasswordInput
              className="h-12"
              id="login-password"
              name="password"
              autoComplete="current-password"
              enterKeyHint="go"
              disabled={form.busy}
              value={form.password}
              placeholder={authText.login.passwordPlaceholder}
              aria-invalid={!!form.errors.password}
              aria-describedby={form.errors.password ? "login-password-error" : undefined}
              onChange={event => form.changePassword(event.target.value)}
            />
            <div className="auth-field-feedback" aria-live="polite" aria-atomic="true">
              {form.errors.password ? (
                <p id="login-password-error" className="auth-field-error">
                  {form.errors.password}
                </p>
              ) : null}
              {form.submitError ? (
                <p id="login-submit-error" className="auth-field-error">
                  {form.submitError}
                </p>
              ) : null}
            </div>
          </div>
          <Button
            variant="primary"
            className="auth-login-submit h-12"
            size="lg"
            type="submit"
            disabled={form.busy}
            loading={form.isSubmitting}
          >
            {form.isSubmitting ? authText.login.submitting : authText.login.submit}
            {!form.isSubmitting ? <ArrowRight aria-hidden="true" /> : null}
          </Button>
        </div>
      </form>
      <div className="auth-card-footer flex items-center justify-center gap-1 text-sm text-text-muted">
        {authText.login.registerPrompt}
        <Button
          variant="link"
          className="px-1 font-medium"
          disabled={form.busy}
          onClick={onRegister}
        >
          {authText.login.register}
        </Button>
      </div>
    </>
  );
}

/** 邮箱登录的字段错误。 */
type LoginErrors = { email?: string; password?: string };
/** 登录表单提供给呈现层的状态与动作。 */
interface LoginFormModel {
  email: string;
  password: string;
  errors: LoginErrors;
  submitError: string;
  provider: "google" | "github" | null;
  busy: boolean;
  isSubmitting: boolean;
  changeEmail: (value: string) => void;
  changePassword: (value: string) => void;
  submit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>;
  social: (provider: "google" | "github") => Promise<void>;
}

/**
 * 管理登录字段、当前提交渠道与错误反馈。
 * @returns 登录表单状态与提交入口。
 */
function useLoginForm(): LoginFormModel {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<LoginErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [pending, setPending] = useState<"email" | SocialLoginProvider | null>(null);
  const busy = pending !== null;
  const isSubmitting = pending === "email";
  const provider = pending === "email" ? null : pending;

  /**
   * 凭证变化后撤下旧登录错误，保留其他字段的校验反馈。
   * @param value 新邮箱。
   * @returns 无返回值。
   */
  const changeEmail = (value: string): void => {
    setEmail(value);
    setSubmitError("");
    setErrors(previous => ({ ...previous, email: undefined }));
  };

  /**
   * 修改密码时同步清除对应错误，保留其他字段反馈。
   * @param value 新密码。
   * @returns 无返回值。
   */
  const changePassword = (value: string): void => {
    setPassword(value);
    setSubmitError("");
    setErrors(previous => ({ ...previous, password: undefined }));
  };

  /**
   * 校验、提交、显示失败；成功时认证动作安全整页回跳。
   * @param event 表单提交事件。
   * @returns 提交处理结束。
   */
  const submit = async (event: SubmitEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (busy) return;
    setSubmitError("");
    const next = {
      email: validateAuthEmail(email, false),
      password: password ? "" : "请输入密码",
    };
    setErrors(next);
    if (next.email || next.password) {
      const input = event.currentTarget.elements.namedItem(next.email ? "email" : "password");
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }
    setPending("email");
    try {
      const result = await signInWithEmail(email.trim(), password);
      if (result.success) return;
      setSubmitError(result.error?.code === "EMAIL_NOT_VERIFIED"
        ? "该账号尚未验证邮箱，请通过下方“创建账号”入口完成验证。"
        : getAuthErrorText(result.error, "暂时无法登录，请稍后重试。"));
    } finally {
      setPending(null);
    }
  };

  /**
   * 发起第三方登录并展示当前渠道的等待状态，取消授权时静默恢复。
   * @param nextProvider 用户选择的认证渠道。
   * @returns 第三方流程结束。
   */
  const social = async (nextProvider: "google" | "github"): Promise<void> => {
    if (busy) return;
    setSubmitError("");
    setPending(nextProvider);
    try {
      const source = resolveAuthSource(searchParams.get("source"));
      const callbackURL = `${window.location.origin}${source}`;
      let result: AuthActionResult;
      switch (nextProvider) {
        case "google":
          result = await signInWithGoogle(callbackURL);
          break;
        case "github":
          result = await signInWithGitHub(callbackURL);
          break;
        default:
          throw new Error("不支持的第三方登录渠道");
      }
      if (!result.success && result.error?.code !== "OAUTH_CANCELLED") {
        toast.error(getAuthErrorText(result.error, "第三方登录暂不可用，请稍后重试。"));
      }
    } catch {
      toast.error("第三方登录暂不可用，请稍后重试。");
    } finally {
      setPending(null);
    }
  };

  return {
    email,
    password,
    errors,
    submitError,
    provider,
    busy,
    isSubmitting,
    changeEmail,
    changePassword,
    submit,
    social,
  };
}

/** 登录卡片支持的第三方认证渠道。 */
type SocialLoginProvider = "google" | "github";

interface SocialLoginButtonsProps {
  disabled: boolean;
  pendingProvider: SocialLoginProvider | null;
  onSignIn: (provider: SocialLoginProvider) => Promise<void>;
}

/**
 * 用共享按钮呈现等权重的认证入口，仅当前渠道显示加载状态。
 * @param props 全局禁用状态、当前认证渠道和发起登录的回调。
 * @returns 支持键盘操作及窄屏布局的第三方登录按钮组。
 */
function SocialLoginButtons({
  disabled,
  pendingProvider,
  onSignIn,
}: SocialLoginButtonsProps): ReactElement {
  return (
    <div role="group" aria-label="第三方登录" className="grid grid-cols-2 gap-3">
      <Button
        variant="outline"
        className="min-h-12 w-full rounded-control"
        aria-label={pendingProvider === "google" ? "正在前往 Google" : "使用 Google 登录"}
        disabled={disabled}
        loading={pendingProvider === "google"}
        icon={<FcGoogle aria-hidden="true" focusable="false" />}
        onClick={() => void onSignIn("google")}
      >
        {pendingProvider === "google" ? "连接中…" : "Google"}
      </Button>
      <Button
        variant="outline"
        className="min-h-12 w-full rounded-control"
        aria-label={pendingProvider === "github" ? "正在等待 GitHub 登录" : "使用 GitHub 登录"}
        disabled={disabled}
        loading={pendingProvider === "github"}
        icon={<FiGithub aria-hidden="true" focusable="false" />}
        onClick={() => void onSignIn("github")}
      >
        {pendingProvider === "github" ? "等待登录…" : "GitHub"}
      </Button>
    </div>
  );
}
