import type { ReactElement } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/**
 * 复用六位数字过滤、自动填充和服务端冷却按钮。
 * @param props 验证码字段与发码状态。
 * @returns 验证码输入及可选发码入口。
 */
export function VerificationCodeInput({ id, value, onChange, error, disabled, send }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
  send?: { busy: boolean; remaining: number; onClick: () => void };
}): ReactElement {
  return <div className="flex gap-2.5">
    <Input id={id} name="code" className="h-12 min-w-0 flex-1" maxLength={6}
      inputMode="numeric" autoComplete="one-time-code" value={value} disabled={disabled}
      aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
      placeholder="6 位数字" onChange={event => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))} />
    {send ? <Button className="h-12 w-[110px] shrink-0" variant="outline" type="button"
      disabled={disabled || send.remaining > 0} loading={send.busy} onClick={send.onClick}>
      {send.busy ? "发送中" : send.remaining > 0 ? `${send.remaining}s` : "获取验证码"}
    </Button> : null}
  </div>;
}
