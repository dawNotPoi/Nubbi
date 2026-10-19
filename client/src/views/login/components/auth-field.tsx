import type { ReactElement, ReactNode } from "react";
import { Label } from "@/components/ui/label";

/**
 * 在字段附近呈现校验错误，输入通过固定错误标识关联辅助说明。
 * @param props 字段标识、标签、错误和共享输入控件。
 * @returns 统一布局的认证字段。
 */
export function AuthField({ id, label, error, children }: {
  id: string; label: string; error?: string; children: ReactNode;
}): ReactElement {
  return <div className="auth-field">
    <Label htmlFor={id}>{label}</Label>
    {children}
    {error ? <p id={`${id}-error`} className="auth-field-error" role="alert">{error}</p> : null}
  </div>;
}
