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

const slashCommandPluginKey = new PluginKey("slashCommand");
type SlashSuggestionProps = SuggestionProps<SuggestionItem>;

const suggestion: Omit<SuggestionOptions<SuggestionItem>, "editor"> = {
  char: "/",
  pluginKey: slashCommandPluginKey,
  allowedPrefixes: null,
  allow: ({ editor }) => !editor.isActive("table"),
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
    };

    /**
     * 建议结束后清理浮层实例，避免保留旧编辑器引用。
     * @returns 无返回值。
     */
    const destroyComponent = () => {
      component?.destroy();
      component = null;
    };

    return {
      onStart: (props: SlashSuggestionProps) => {
        ensureComponent(props);
      },

      onUpdate: (props: SlashSuggestionProps) => {
        ensureComponent(props);
      },

      onKeyDown: (props: SuggestionKeyDownProps) => {
        if (props.event.key === "Escape") {
          destroyComponent();
          return false;
        }

        return component?.ref?.onKeyDown(props) ?? false;
      },

      onExit: () => {
        destroyComponent();
      },
    };
  },
};

/** 在可用的光标位置识别斜杠输入并驱动命令候选。 */
export const SlashCommandExtension = Extension.create({
  name: "slashCommand",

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
