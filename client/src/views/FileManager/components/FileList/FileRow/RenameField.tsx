import type { FileListItem } from "@shared/contracts/file";
import { Input } from "@/components/ui/input";
import { splitFileName } from "@/lib/file/presentation";
import { useLayoutEffect, useRef, useState, type ReactElement } from "react";

interface RenameFieldProps {
  item: FileListItem;
  save: (name: string) => Promise<boolean>;
  close: () => void;
}

/**
 * 文件只选中主名。输入法确认和控件内的提交取消不依赖列表按键。
 * @param props 当前条目、保存和退出编辑动作。
 * @returns 独立处理失焦与提交的行内输入框。
 */
export default function RenameField({ item, save, close }: RenameFieldProps): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const locked = useRef(false);
  const ready = useRef(false);
  const [saving, setSaving] = useState(false);

  useLayoutEffect(() => {
    // 等菜单恢复焦点后再选中文本，防止首次失焦把默认名立即提交。
    const frame = requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(
        0,
        item.kind === "folder" ? item.name.length : splitFileName(item.name)[0].length,
      );
      ready.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [item.kind, item.name]);

  /** 键盘提交后焦点回到原行，鼠标失焦不抢回用户刚选择的控件。 */
  const finish = async (commit: boolean, refocus: boolean): Promise<void> => {
    if (!ready.current || locked.current) return;
    locked.current = true;
    const node = input.current;
    const row = node?.closest("li");
    if (commit && node && node.value.trim() !== item.name) {
      setSaving(true);
      await save(node.value);
    }
    if (refocus && document.activeElement === node) row?.focus({ preventScroll: true });
    close();
  };

  return (
    <Input
      className="renameField"
      ref={input}
      aria-label="重命名"
      maxLength={255}
      defaultValue={item.name}
      readOnly={saving}
      onBlur={() => void finish(true, false)}
      onKeyDown={(event) => {
        if (
          event.nativeEvent.isComposing ||
          event.keyCode === 229 ||
          !["Enter", "Escape"].includes(event.key)
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        void finish(event.key === "Enter", true);
      }}
    />
  );
}
