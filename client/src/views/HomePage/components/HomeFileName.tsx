import { splitFileName } from "@/lib/file/presentation";
import type { ReactElement } from "react";

/**
 * @param props 包含扩展名的原始文件名。
 * @returns 优先截断主文件名并保留完整悬停提示的行内标题。
 */
export default function HomeFileName({ name }: { name: string }): ReactElement {
  const [stem, suffix] = splitFileName(name);
  return (
    <span className="flex min-w-0 flex-1 items-center font-medium" title={name}>
      <span className="min-w-0 flex-[0_1_auto] truncate">{stem}</span>
      {suffix && <span className="max-w-[44%] flex-none truncate">{suffix}</span>}
    </span>
  );
}
