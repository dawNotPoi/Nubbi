import { useState, type ReactElement } from "react";
import {
  Bold,
  Check,
  Code2,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  Link2Off,
  Strikethrough,
  X,
} from "lucide-react";
import { useEditorMode } from "../../editorModeContext";
import MenuButton from "./MenuButton";
import type { EditorMenuProps } from "./types";

const BLOCKS = [
  { label: "正文", value: "paragraph" },
  { label: "一级标题", value: "h1" },
  { label: "二级标题", value: "h2" },
  { label: "三级标题", value: "h3" },
  { label: "无序列表", value: "bullet" },
  { label: "有序列表", value: "ordered" },
  { label: "引用", value: "quote" },
];

/** 通过宿主选择器切换区块类型，独立嵌入时仍可使用原生下拉。 */
function BlockSelect({ editor, state }: EditorMenuProps): ReactElement {
  const Select = useEditorMode().components?.LanguageSelect;
  const value = state?.isBulletList
    ? "bullet"
    : state?.isOrderedList
      ? "ordered"
      : state?.isBlockquote
        ? "quote"
        : state?.isHeading1
          ? "h1"
          : state?.isHeading2
            ? "h2"
            : state?.isHeading3
              ? "h3"
              : "paragraph";
  const change = (next: string): void => {
    const chain = editor.chain().focus().clearNodes();
    switch (next) {
      case "h1":
        chain.setHeading({ level: 1 }).run();
        break;
      case "h2":
        chain.setHeading({ level: 2 }).run();
        break;
      case "h3":
        chain.setHeading({ level: 3 }).run();
        break;
      case "bullet":
        chain.toggleBulletList().run();
        break;
      case "ordered":
        chain.toggleOrderedList().run();
        break;
      case "quote":
        chain.toggleBlockquote().run();
        break;
      default:
        chain.setParagraph().run();
    }
  };
  const props = {
    value,
    "aria-label": "段落类型",
    className: "h-8 min-h-8 w-24 rounded-compact border-0 bg-transparent px-2 text-[13px]",
  };
  if (Select) return <Select {...props} options={BLOCKS} onValueChange={change} />;
  return (
    <select {...props} onChange={(event) => change(event.target.value)}>
      {BLOCKS.map((block) => (
        <option key={block.value} value={block.value}>
          {block.label}
        </option>
      ))}
    </select>
  );
}

/** 分隔选区菜单中的相邻格式组。 */
const Separator = (): ReactElement => <div className="mx-1 h-5 w-px bg-border-default" />;

/**
 * 将行内文字格式操作放在同一组中。
 * @param props 编辑器与当前选区状态。
 * @returns 行内格式工具组。
 */
const TextFormatMenu = ({ editor, state }: EditorMenuProps): ReactElement => {
  const [link, setLink] = useState<string | null>(null);
  const { onNotify } = useEditorMode();
  const close = (): void => {
    setLink(null);
    editor.commands.focus();
  };
  if (link !== null) {
    return (
      <form
        className="flex items-center gap-1"
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
            if (event.key === "Enter") event.preventDefault();
            return;
          }
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          close();
        }}
        onSubmit={(event) => {
          event.preventDefault();
          const href = link.trim();
          if (!href) return;
          if (editor.chain().focus().setLink({ href }).run()) close();
          else onNotify?.({ tone: "warning", message: "请检查链接地址" });
        }}
      >
        <input
          className="w-48 rounded-compact border border-border-default px-2 py-1 text-sm"
          aria-label="链接地址"
          autoFocus
          placeholder="输入链接地址"
          value={link}
          onChange={(event) => setLink(event.target.value)}
        />
        <button
          type="submit"
          className="grid size-8 place-items-center rounded-compact tool-feedback"
          aria-label="应用链接"
          disabled={!link.trim()}
        >
          <Check size={16} />
        </button>
        {state?.isLink && (
          <MenuButton
            label="移除链接"
            onClick={() => {
              editor.chain().focus().unsetLink().run();
              close();
            }}
          >
            <Link2Off size={16} />
          </MenuButton>
        )}
        <MenuButton label="取消" onClick={close}>
          <X size={16} />
        </MenuButton>
      </form>
    );
  }
  return (
    <div className="flex items-center gap-0.5">
      {!state?.isInTable && (
        <>
          <BlockSelect editor={editor} state={state} />
          <Separator />
        </>
      )}
      <MenuButton
        label="加粗"
        active={state?.isBold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold size={16} />
      </MenuButton>
      <MenuButton
        label="斜体"
        active={state?.isItalic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic size={16} />
      </MenuButton>
      <MenuButton
        label="删除线"
        active={state?.isStrike}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      >
        <Strikethrough size={16} />
      </MenuButton>
      <MenuButton
        label="行内代码"
        active={state?.isCode}
        onClick={() => editor.chain().focus().toggleCode().run()}
      >
        <Code2 size={16} />
      </MenuButton>
      <MenuButton
        label="链接"
        active={state?.isLink}
        onClick={() => {
          const href: unknown = editor.getAttributes("link").href;
          setLink(typeof href === "string" ? href : "");
        }}
      >
        <Link2 size={16} />
      </MenuButton>
      {(state?.isBulletList || state?.isOrderedList) && (
        <>
          <Separator />
          <MenuButton
            label="缩进"
            disabled={!state?.canIndent}
            onClick={() => editor.chain().focus().sinkListItem("listItem").run()}
          >
            <IndentIncrease size={16} />
          </MenuButton>
          <MenuButton
            label="取消缩进"
            disabled={!state?.canOutdent}
            onClick={() => editor.chain().focus().liftListItem("listItem").run()}
          >
            <IndentDecrease size={16} />
          </MenuButton>
        </>
      )}
    </div>
  );
};

export default TextFormatMenu;
