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
import { articleSuggestions } from "./articleSuggestions";
import type { EditorServices } from "../../types";

const slashCommandPluginKey = new PluginKey<{ active: boolean }>("slashCommand");
const articlePluginKey = new PluginKey<{ active: boolean }>("articleReference");
type MenuProps = SuggestionProps<SuggestionItem>;
type MenuOptions = Omit<SuggestionOptions<SuggestionItem>, "editor">;

const suggestion: MenuOptions = {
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
};

/**
 * 两类候选分别维护匹配范围，共用弹层定位、输入法保护和键盘操作。
 * @param key 本次建议所属的插件。
 * @param message 没有可选文章时展示的状态。
 * @returns 为当前编辑器独立创建的建议渲染器。
 */
function renderMenu(
  key: PluginKey<{ active: boolean }>,
  message?: (props: MenuProps) => string,
): NonNullable<MenuOptions["render"]> {
  return () => {
    let component: ReactRenderer<SuggestionListRef> | null = null;

    /** 补充外部点击退出建议的行为，让命令状态与弹层同步。 */
    const withPopoverProps = (props: MenuProps) => ({
      ...props,
      label: key === articlePluginKey ? "引用公开文章" : "斜杠命令",
      message: message?.(props),
      onClickOutside: () => {
        if (!props.editor.isDestroyed) exitSuggestion(props.editor.view, key);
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
    const ensureComponent = (props: MenuProps): void => {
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
      onStart: ensureComponent,
      onUpdate: ensureComponent,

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
        if (!editor.isDestroyed && key.getState(editor.state)?.active) return;
        destroyComponent();
      },
    };
  };
}

/** 复用编辑器实例，在可编辑文本中提供斜杠命令与可选文章引用。 */
export const SuggestionsExtension = Extension.create<{ getServices: () => EditorServices }>({
  name: "slashCommand",

  /** 通过软键盘收起、焦点跳转等方式离开编辑器时同步退出建议。 */
  onBlur({ editor }) {
    if (editor.isDestroyed) return;
    for (const key of [slashCommandPluginKey, articlePluginKey]) {
      if (key.getState(editor.state)?.active) exitSuggestion(editor.view, key);
    }
  },

  /** 将命令候选规则绑定到当前编辑器实例。 */
  addProseMirrorPlugins() {
    const articles = articleSuggestions(this.options.getServices);
    return [
      Suggestion({
        editor: this.editor,
        ...suggestion,
        render: renderMenu(slashCommandPluginKey),
      }),
      Suggestion({
        editor: this.editor,
        ...articles.options,
        pluginKey: articlePluginKey,
        // 仅新输入的 @ 能启动请求。工具栏定位等无正文变更的事务要保留已有查询。
        shouldShow: ({ editor, range, transaction }) => {
          if (transaction.getMeta("paste") || transaction.getMeta("preventUpdate")) return false;
          if (articlePluginKey.getState(editor.state)?.active) return true;
          return transaction.docChanged && transaction.mapping.invert().mapResult(range.from).deleted;
        },
        render: renderMenu(articlePluginKey, articles.message),
      }),
    ];
  },
});
