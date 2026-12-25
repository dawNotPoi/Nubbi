import type { ReactElement } from "react";
import type { HomeController } from "../hooks/useHomeController";

/**
 * @param props 共享时钟和包含用户名的分时问候。
 * @returns 随本地日期更新的单行问候与日期。
 */
export default function HomeGreeting({
  greeting,
  now,
}: Pick<HomeController, "greeting" | "now">): ReactElement {
  const date = new Date(now);
  return (
    <div className="min-w-0 md:flex-[1_1_200px]">
      <h1
        title={greeting}
        className="truncate text-xl font-semibold leading-7 md:text-[28px] md:leading-9"
      >
        {greeting}
      </h1>
      <p className="text-[12.5px] leading-[18px] text-text-muted tabular-nums md:mt-1 md:text-[13px]">
        {date.getMonth() + 1}月{date.getDate()}日 · 星期{"日一二三四五六"[date.getDay()]}
      </p>
    </div>
  );
}
