import { LoaderCircle } from "lucide-react";
import type { ReactElement } from "react";
import type { ConnectionSignalKind } from "../../model/connectionStatus";

type ConnectionSignalIconProps = {
  kind: ConnectionSignalKind;
};

/**
 * 渲染极简连接信号图标：三格满信号、两格波动、红色重连旋转或断连斜杠。
 * @param props 当前连接语义对应的图标类型。
 * @returns 无障碍隐藏的矢量图标。
 */
export function ConnectionSignalIcon({
  kind,
}: ConnectionSignalIconProps): ReactElement {
  if (kind === "reconnecting") {
    return (
      <LoaderCircle
        size={13.5}
        className="animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
    );
  }

  if (kind === "offline") {
    return (
      <svg
        width={14}
        height={14}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M3 13V11M7.5 13V8.5M12 13V5M2.5 2.5l11 11" />
      </svg>
    );
  }

  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
    >
      <rect x={2} y={10} width={2.6} height={4} rx={1} />
      <rect x={6.7} y={6.5} width={2.6} height={7.5} rx={1} />
      <rect
        x={11.4}
        y={3}
        width={2.6}
        height={11}
        rx={1}
        opacity={kind === "bars-medium" ? 0.25 : 1}
      />
    </svg>
  );
}
