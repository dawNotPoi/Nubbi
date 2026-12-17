import { TAG_STYLES } from "@/lib/note/tag-style";
import { createTagColorAtom } from "@/store/atom/tagAtom";
import clsx from "clsx";
import { X } from "lucide-react";
import { useAtomValue } from "jotai";
import { useMemo, type ReactElement } from "react";

/**
 * 在笔记相关界面统一显示标签名称，交互由所在的按钮或菜单项负责。
 * @param props 标签名称、宽度约束与编辑态取消提示。
 * @returns 使用主题色组、长名称可省略的标签卡片。
 */
export function NoteTag({
  name,
  className,
  removable = false,
}: {
  name: string;
  className?: string;
  removable?: boolean;
}): ReactElement {
  const colorAtom = useMemo(() => createTagColorAtom(name), [name]);
  const color = useAtomValue(colorAtom);
  return (
    <span className={clsx("nubbi-tag", TAG_STYLES[color], className)} title={name}>
      <span className="truncate">{name}</span>
      {removable && <X aria-hidden="true" className="ml-1 size-3 shrink-0" />}
    </span>
  );
}
