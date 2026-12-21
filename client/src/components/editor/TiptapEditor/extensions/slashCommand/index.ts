import { Extension } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import { ReactRenderer } from "@tiptap/react";
import Suggestion, {
  exitSuggestion,
  type SuggestionKeyDownProps,
  type SuggestionOptions,
  type SuggestionProps,
} from "@tiptap/suggestion";
import type { SuggestionListRef } from "./SuggestionList";
import SuggestionPopover from "./SuggestionPopover";
import { getSuggestions, type SuggestionItem } from "./suggestions";

const slashCommandPluginKey = new PluginKey<{ active: boolean }>("slashCommand");
type SlashSuggestionProps = SuggestionProps<SuggestionItem>;

const suggestion: Omit<SuggestionOptions<SuggestionItem>, "editor"> = {
  char: "/",
  pluginKey: slashCommandPluginKey,
  allowedPrefixes: ["\\s"],
  allow: ({ editor, state, range }) => {
    const start = state.doc.resolve(range.from);
    if (!editor.isEditable || start.parent.type.spec.code) return false;
    for (let depth = start.depth; depth > 0; depth--) {
      if (start.node(depth).type.name === "table") return false;
    }
    // 跨格式边界也检查斜杠前的真实字符，防止拆成多个文本节点的路径误触发。
    const before = start.nodeBefore;
    if (before && before.type.name !== "hardBreak" && !/\s$/u.test(before.text ?? "")) return false;
    const marks = start.nodeAfter?.marks ?? [];
    if (marks.some((mark) => mark.type.spec.code || mark.type.name === "link")) return false;
    const suffix = state.doc.resolve(range.to).nodeAfter?.text ?? "";
    if (/^[^\s]*[\\/:.?#]/u.test(suffix)) return false;
    const query = state.doc.textBetween(range.from + 1, range.to);
    return !/[\\/:.?#]/u.test(query) && getSuggestions({ query }).length > 0;
  },
  decorationClass: "dn-editor__slash-command-match",
  decorationEmptyClass: "dn-editor__slash-command-match--empty",
  initialItems: getSuggestions({ query: "" }),
  items: getSuggestions,
  render: () => {
    let component: ReactRenderer<SuggestionListRef> | null = null;

    /** 补充外部点击退出建议的行为，让命令状态与弹层同步。 */
    const withPopoverProps = (props: SlashSuggestionProps) => ({
      ...props,
      onClickOutside: () => {
        exitSuggestion(props.editor.view, slashCommandPluginKey);
      },
    });

    /** 只有命令结束或所属编辑器销毁时才释放，热切换菜单插件不改变当前查询。 */
    const destroyComponent = (): void => {
      component?.editor.off("destroy", destroyComponent);
      component?.destroy();
      component = null;
    };

    /**
     * 首次展示时创建建议浮层，查询变化时复用已有实例。
     * @param props 当前光标位置和命令候选。
     * @returns 无返回值。
     */
    const ensureComponent = (props: SlashSuggestionProps) => {
      if (component) {
        component.updateProps(withPopoverProps(props));
        return;
      }

      component = new ReactRenderer(SuggestionPopover, {
        props: withPopoverProps(props),
        editor: props.editor,
      });
      props.editor.on("destroy", destroyComponent);
    };

    return {
      onStart: (props: SlashSuggestionProps) => {
        ensureComponent(props);
      },

      onUpdate: (props: SlashSuggestionProps) => {
        ensureComponent(props);
      },

      onKeyDown: (props: SuggestionKeyDownProps) => {
        if (props.event.isComposing || props.view.composing || props.event.keyCode === 229)
          return false;
        if (props.event.key === "Escape") {
          // 建议插件负责清理匹配范围，本次按键不应继续关闭宿主弹窗。
          props.event.stopPropagation();
          return true;
        }

        return component?.ref?.onKeyDown(props) ?? false;
      },

      onExit: ({ editor }) => {
        // 切换模式时 ProseMirror 重建插件视图，也会调用退出回调，此时建议状态仍有效。
        if (!editor.isDestroyed && slashCommandPluginKey.getState(editor.state)?.active) return;
        destroyComponent();
      },
    };
  },
};

/** 在可用的光标位置识别斜杠输入并驱动命令候选。 */
export const SlashCommandExtension = Extension.create({
  name: "slashCommand",

  /** 通过软键盘收起、焦点跳转等方式离开编辑器时同步退出建议。 */
  onBlur({ editor }) {
    if (!editor.isDestroyed && slashCommandPluginKey.getState(editor.state)?.active) {
      exitSuggestion(editor.view, slashCommandPluginKey);
    }
  },

  /** 将命令候选规则绑定到当前编辑器实例。 */
  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...suggestion,
      }),
    ];
  },
});
