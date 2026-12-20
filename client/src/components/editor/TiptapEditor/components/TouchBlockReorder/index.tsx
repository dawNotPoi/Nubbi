import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { GripVertical } from "lucide-react";
import { type ReactElement, useLayoutEffect, useRef, useState } from "react";
import { bindTouchReorder, type TouchReorderBinding } from "../../touchReorder/gesture";
import type { BlockPreview } from "../../touchReorder/preview";
import TouchFormatToolbar from "../TouchFormatToolbar";
import "./style.css";

/**
 * 正文未聚焦时也可长按排序，只有输入时才挂载格式栏和键盘监听。
 * @param props 当前可编辑的触控实例。
 * @returns 与可编辑 DOM 分离的跟手预览、投放线和工具栏。
 */
export default function TouchBlockReorder({ editor }: { editor: Editor }): ReactElement {
  const layer = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const binding = useRef<TouchReorderBinding | null>(null);
  const [armed, setArmed] = useState(false);
  const [preview, setPreview] = useState<BlockPreview | null>(null);
  const focused = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isFocused && current.isEditable,
  });

  useLayoutEffect(() => {
    if (!layer.current?.parentElement || !ghost.current || !line.current || editor.isDestroyed)
      return;
    const current = bindTouchReorder(editor, {
      host: layer.current.parentElement,
      layer: layer.current,
      ghost: ghost.current,
      line: line.current,
      onArmed: setArmed,
      onPreview: setPreview,
    });
    binding.current = current;
    return () => {
      binding.current = null;
      current.dispose();
    };
  }, [editor]);

  return (
    <>
      <div ref={layer} className="dn-editor__touch-layer" aria-hidden hidden={!preview}>
        <div ref={ghost} className="dn-editor__touch-ghost">
          <GripVertical size={18} />
          {preview?.image && <img src={preview.image} alt="" draggable={false} />}
          <div>
            <span>{preview?.title}</span>
            {preview?.summary && <p>{preview.summary}</p>}
          </div>
        </div>
        <div ref={line} className="dn-editor__touch-line" />
      </div>
      {focused && (
        <TouchFormatToolbar
          editor={editor}
          armed={armed}
          onToggleDrag={() => binding.current?.toggleCurrent()}
        />
      )}
    </>
  );
}
