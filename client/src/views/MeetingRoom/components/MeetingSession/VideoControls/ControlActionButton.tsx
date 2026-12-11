import { Button } from "@/components/ui/button";
import type { ReactElement, ReactNode } from "react";

type ControlActionButtonProps = {
  label: string;
  icon: ReactNode;
  active: boolean;
  appearance?: "sharing";
  count?: { value: number; label: string; mode: "inline" | "unread" };
  busy?: boolean;
  onClick: () => void;
};

/**
 * 将计数裁剪到两位数上限展示。
 * @param value 计数数值。
 * @returns 超过 99 时返回 `99+` 的显示文本。
 */
function formatControlCount(value: number): string {
  return value > 99 ? "99+" : String(value);
}

/**
 * 渲染底部控制栏单个主控按钮，支持内联人数或右上角未读角标。
 * @param props 按钮标题、图标、激活状态及可选计数。
 * @returns 统一热区规格的底部控制按钮。
 */
export function ControlActionButton({
  label,
  icon,
  active,
  appearance,
  count,
  busy,
  onClick,
}: ControlActionButtonProps): ReactElement {
  const countText = count ? formatControlCount(count.value) : undefined;
  const isInlineCount = count?.mode === "inline";
  const isUnreadCount = count?.mode === "unread";

  return (
    <Button
      variant="ghost"
      pressable
      className="meeting-room__control-action"
      aria-pressed={active}
      data-appearance={appearance}
      loading={busy}
      aria-label={count ? `${label}，${count.value} ${count.label}` : label}
      title={label}
      onClick={onClick}
    >
      {!busy && icon}
      <span
        className={
          isInlineCount
            ? "meeting-room__control-label meeting-room__control-label--inline"
            : "meeting-room__control-label"
        }
      >
        {label}
        {isInlineCount && (
          <span className="meeting-room__control-inline-count" aria-hidden="true">
            {countText}
          </span>
        )}
      </span>
      {isInlineCount && (
        <span
          className="meeting-room__control-badge meeting-room__control-badge--mobile"
          aria-hidden="true"
        >
          {countText}
        </span>
      )}
      {isUnreadCount && (
        <span
          className="meeting-room__control-badge"
          data-unread="true"
          aria-hidden="true"
        >
          {countText}
        </span>
      )}
    </Button>
  );
}
