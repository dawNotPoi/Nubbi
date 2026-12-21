import type { ReactElement, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * 在字段附近呈现校验错误，输入通过固定错误标识关联辅助说明。
 * @param props 字段标识、标签、错误、常驻提示和共享输入控件。
 * @returns 统一布局的认证字段。
 */
export function AuthField({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}): ReactElement {
  return (
    <div className="auth-field">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <div className="auth-field-feedback">
        {error ? (
          <p id={`${id}-error`} className="auth-field-error" role="alert">
            {error}
          </p>
        ) : hint ? (
          <p id={`${id}-hint`} className="auth-field-hint">{hint}</p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * 先清除粘贴内容中的分隔符再截取六位数字，避免原生长度限制提前截断验证码。
 * @param props 验证码字段与发码状态。
 * @returns 验证码输入及可选发码入口。
 */
export function VerificationCodeInput({
  id,
  value,
  onChange,
  error,
  disabled,
  send,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  send?: { busy: boolean; remaining: number; onClick: () => void };
}): ReactElement {
  return (
    <div className="flex gap-2.5">
      <Input
        id={id}
        name="code"
        className="h-11 min-w-0 flex-1"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={value}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        placeholder="6 位验证码"
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
      />
      {send ? (
        <Button
          className="h-11 w-[120px] shrink-0 px-2 text-xs"
          variant="outline"
          type="button"
          disabled={disabled || send.remaining > 0}
          loading={send.busy}
          onClick={send.onClick}
          aria-label={send.remaining > 0 ? `${send.remaining} 秒后可重新发送验证码` : "发送验证码"}
        >
          {send.busy ? "发送中" : send.remaining > 0 ? `${send.remaining} 秒后重发` : "发送验证码"}
        </Button>
      ) : null}
    </div>
  );
}

interface EmailVerificationFieldsProps {
  prefix: string;
  email: string;
  code: string;
  errors: { email?: string; code?: string };
  disabled: boolean;
  sending: boolean;
  requested: boolean;
  remaining: number;
  onEmailChange: (value: string) => void;
  onCodeChange: (value: string) => void;
  onSend: () => void;
}

/**
 * 将邮箱和验证码放在同一区域，始终展示两个独立且有标签的输入框。
 * @param props 字段值、错误以及原有发码状态和动作。
 * @returns 注册和重置共用的邮箱验证区域。
 */
export function EmailVerificationFields({
  prefix,
  email,
  code,
  errors,
  disabled,
  sending,
  requested,
  remaining,
  onEmailChange,
  onCodeChange,
  onSend,
}: EmailVerificationFieldsProps): ReactElement {
  const emailId = `${prefix}-email`;
  const codeId = `${prefix}-code`;

  return (
    <fieldset className="auth-email-group">
      <legend>邮箱</legend>
      <div className="auth-email-fields">
        <div className="auth-field">
          <Label className="sr-only" htmlFor={emailId}>
            邮箱地址
          </Label>
          <Input
            id={emailId}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            className="h-11"
            placeholder="请输入邮箱地址"
            value={email}
            disabled={disabled || sending}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? `${emailId}-error` : undefined}
            onChange={(event) => onEmailChange(event.target.value)}
          />
          <div className="auth-field-feedback">
            {errors.email ? (
              <p id={`${emailId}-error`} className="auth-field-error" role="alert">
                {errors.email}
              </p>
            ) : null}
          </div>
        </div>
        <div className="auth-field">
          <Label className="sr-only" htmlFor={codeId}>
            邮箱验证码
          </Label>
          <VerificationCodeInput
            id={codeId}
            value={code}
            onChange={onCodeChange}
            error={errors.code}
            disabled={disabled}
            send={{ busy: sending, remaining, onClick: onSend }}
          />
          <div className="auth-field-feedback">
            {errors.code ? (
              <p id={`${codeId}-error`} className="auth-field-error" role="alert">
                {errors.code}
              </p>
            ) : null}
          </div>
        </div>
      </div>
      <p className="auth-delivery-status" role="status">
        {sending
          ? "正在请求发送验证码…"
          : requested
            ? "已请求发送，请查收邮箱。"
            : "验证码将发送至上方邮箱。"}
      </p>
    </fieldset>
  );
}
