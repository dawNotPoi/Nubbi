import type { ReactElement } from "react";

/**
 * 用轻量进度提示区分会话确认与路由分片等待。
 * @param props 当前等待任务的无障碍说明。
 * @returns 与应用底色融合的加载提示。
 */
export function RoutePending({ label = "正在加载页面" }: { label?: string }): ReactElement {
  return (
    <div className="min-h-[100dvh] bg-surface" role="status" aria-label={label}>
      <div aria-hidden="true" className="h-0.5 w-full overflow-hidden bg-border-row">
        <div className="h-full w-1/3 animate-pulse bg-[var(--brand)] motion-reduce:animate-none" />
      </div>
    </div>
  );
}
