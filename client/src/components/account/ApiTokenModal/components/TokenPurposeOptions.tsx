import type { ApiKeyPurpose } from "@shared/contracts/apiKey";
import { useId, type ReactElement } from "react";
import { TOKEN_PURPOSES } from "../model";

interface TokenPurposeOptionsProps {
  labelledBy: string;
  disabled: boolean;
  purpose: ApiKeyPurpose;
  onChange: (purpose: ApiKeyPurpose) => void;
}

/**
 * 创建前逐项展示权限，整行可选，键盘和读屏保留原生单选语义。
 * @param props 分组标签、忙碌状态、当前用途和选择回调。
 * @returns 桌面弹窗与手机面板共用的用途列表。
 */
export function TokenPurposeOptions({
  labelledBy,
  disabled,
  purpose,
  onChange,
}: TokenPurposeOptionsProps): ReactElement {
  const id = useId();
  return (
    <fieldset aria-labelledby={labelledBy} disabled={disabled} className="token-purpose-options">
      {Object.values(TOKEN_PURPOSES).map(({ value, Icon, label, description }) => (
        <label key={value}>
          <span>
            <Icon aria-hidden="true" />
            <strong id={id + value}>{label}</strong>
            <small id={id + value + "-scope"}>{description}</small>
          </span>
          <input
            type="radio"
            name={id}
            value={value}
            checked={purpose === value}
            aria-labelledby={id + value}
            aria-describedby={id + value + "-scope"}
            onChange={() => onChange(value)}
          />
        </label>
      ))}
    </fieldset>
  );
}
