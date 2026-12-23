import { Input } from "@/components/ui/input";
import { useLayoutEffect, useRef, type ReactElement } from "react";

interface RenameInputProps {
  title: string;
  onFinish: (value: string | null, keyboard: boolean) => void;
}

/**
 * 每次打开使用独立草稿，避免回车或取消后失焦再次提交。
 * @param props 当前标题和结束回调，空值表示放弃修改。
 * @returns 自动聚焦且选中原有标题的输入框。
 */
export function RenameInput({ title, onFinish }: RenameInputProps): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const finished = useRef(false);

  useLayoutEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  /** 键盘结束时焦点退回标题，失焦提交时尊重用户刚点击的目标。 */
  const finish = (reason: "Enter" | "Escape" | "blur"): void => {
    if (finished.current) return;
    finished.current = true;
    const title = reason === "Escape" ? null : input.current?.value.trim() || null;
    onFinish(title, reason !== "blur");
  };

  return (
    <Input
      ref={input}
      aria-label="重命名笔记"
      className="note-library__rename"
      defaultValue={title}
      onBlur={() => finish("blur")}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key !== "Enter" && event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        finish(event.key);
      }}
    />
  );
}
