import type { ReactElement, Ref } from "react";
import { useEditorMode } from "../../editorModeContext";
import LinkActions, { type LinkActionsProps } from "./LinkActions";
import "./style.css";

interface LinkPopoverProps extends LinkActionsProps {
  ref: Ref<HTMLDivElement>;
  owner: string;
  onDismiss: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}

/**
 * 显示当前地址和可用操作，未提供修改能力时只保留打开和复制。
 * @param props 浮条定位引用、所在编辑器和链接操作。
 * @returns 链接操作条或原位编辑框。
 */
export default function LinkPopover({
  ref,
  owner,
  onDismiss,
  onPointerEnter,
  onPointerLeave,
  href,
  onOpen,
  onApply,
}: LinkPopoverProps): ReactElement {
  const { mode } = useEditorMode();
  return (
    <div
      ref={ref}
      role="group"
      aria-label="链接操作"
      data-editor-mode={mode}
      data-format-menu-owner={owner}
      className="dn-editor__link-popover"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onMouseDown={(event) => {
        if (event.target instanceof Element && event.target.closest("button"))
          event.preventDefault();
      }}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (
          event.key !== "Escape" ||
          event.nativeEvent.isComposing ||
          event.nativeEvent.keyCode === 229
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
      }}
    >
      <LinkActions key={href} href={href} onOpen={onOpen} onApply={onApply} />
    </div>
  );
}
