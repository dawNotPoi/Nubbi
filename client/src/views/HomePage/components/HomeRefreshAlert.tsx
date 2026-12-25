import { Button } from "@/components/ui/button";
import type { ReactElement } from "react";
import type { HomeSectionState } from "../hooks/useHomeController";

interface HomeRefreshAlertProps extends Pick<HomeSectionState<unknown>, "retry" | "retrying"> {
  title: string;
}

/**
 * @param props 所属分区标题、已有内容刷新失败后的重试动作与请求状态。
 * @returns 不覆盖上次成功列表的刷新提示。
 */
export default function HomeRefreshAlert({
  title,
  retry,
  retrying,
}: HomeRefreshAlertProps): ReactElement | null {
  if (!retry) return null;
  return (
    <div
      role="status"
      className="flex min-h-11 items-center justify-between gap-2 px-3 text-[13px] text-text-muted"
    >
      刷新失败，仍显示上次内容
      <Button
        variant="ghost"
        size="xs"
        className="max-md:min-w-11 pointer-coarse:min-h-11"
        loading={retrying}
        aria-label={`重试刷新${title}`}
        onClick={retry}
      >
        重试
      </Button>
    </div>
  );
}
