import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { ReactElement } from "react";
import { LOBBY_DEVICES, type LobbyViewProps } from "./lobby";

/**
 * 只在等待权限或设备报错时补充提示，常态开关信息由预览区展示。
 * @param props 本机设备状态、等待授权标记与跳过授权直接加入操作。
 * @returns 两端共用的授权提示和逐路错误反馈。
 */
export function LobbyDeviceFeedback({
  media,
  pending,
  onSkipPending,
}: Pick<LobbyViewProps, "media" | "pending" | "onSkipPending">): ReactElement {
  return (
    <>
      {pending && (
        <p
          role="status"
          className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-[13px] leading-5 text-text-muted"
        >
          <span>正在等待设备权限</span>
          <Button
            variant="link"
            className="h-auto p-0 text-[13px] font-medium"
            onClick={onSkipPending}
          >
            跳过并直接加入
          </Button>
        </p>
      )}
      {LOBBY_DEVICES.map(({ kind }) =>
        media.errors[kind] ? (
          <Alert key={kind} className="mt-3" tone="warning" title={media.errors[kind]} />
        ) : null,
      )}
    </>
  );
}
