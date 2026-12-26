import type { Editor } from "@tiptap/core";
import type { ComponentType, ReactElement, ReactNode } from "react";
import type { InteractionMode } from "./model/interactionMode";

/** 编辑器在不同宿主中的显示方式。 */
export type TiptapEditorVariant = "editor" | "draft";

/** 不携带宿主 UI 对象的编辑器通知。 */
export interface EditorNotification {
  /** 用于选择通知的语义色与播报方式。 */
  tone: "success" | "error" | "info" | "warning";
  /** 可直接展示的提示内容。 */
  message: string;
}

/** 图片面板只借用宿主的弹层，操作状态和内容仍由图片节点持有。 */
export interface EditorImagePanelProps {
  /** 受控的面板开关。 */
  open: boolean;
  /** 当前使用触控交互，适合用底部抽屉承载。 */
  touch: boolean;
  /** 对话框标题或浮层的无障碍名称。 */
  title: string;
  /** 只有少量操作时允许宿主收窄浮层。 */
  compact: boolean;
  /** 已包含无障碍名称的打开按钮，宿主可直接组合为触发器。 */
  trigger: ReactElement;
  /** 来源选择、属性编辑或图集管理等面板内容。 */
  children: ReactNode;
  /**
   * 切换面板时由编辑器协调图片选区。
   * @param open 宿主请求的下一次开关状态。
   * @returns 无返回值。
   */
  onOpenChange: (open: boolean) => void;
}

/** 宿主可将代码语言选项交给自己的选择器。 */
export interface EditorLanguageSelectProps {
  /** 已规范化的当前语言标识。 */
  value: string;
  /** 显示名称和写入代码块的标识。 */
  options: { label: string; value: string }[];
  /** 编辑器提供的工具栏尺寸与样式。 */
  className: string;
  /** 选择器的无障碍名称。 */
  "aria-label": string;
  /**
   * 仅修改当前代码块的语言属性。
   * @param value 已选语言标识。
   * @returns 无返回值。
   */
  onValueChange: (value: string) => void;
}

/** 可替换的宿主控件，未提供时使用编辑器自带的交互。 */
export interface EditorComponents {
  /** 图片来源与管理面板，省略时使用内置对话框。 */
  ImagePanel?: ComponentType<EditorImagePanelProps>;
  /** 代码语言选择器，省略时使用原生下拉框。 */
  LanguageSelect?: ComponentType<EditorLanguageSelectProps>;
}

/** 编辑器和非 React 扩展共享的宿主能力。 */
export interface EditorServices {
  /** 可选的公开文章来源。独立使用时不主动访问任何站点。 */
  articles?: {
    origin: string;
    search: (query: string, signal: AbortSignal) => Promise<{ id: string; title: string }[]>;
  };
  /**
   * 上传一张正文图片。未提供时仅保留外链。
   * @param file 用户选择、粘贴或拖入的文件。
   * @param signal 删除占位或离开编辑器时中止，可由只需文件的宿主忽略。
   * @returns 可写入 Markdown 的图片地址。
   */
  onUploadImage?: (file: File, signal?: AbortSignal) => Promise<string>;
  /** 宿主支持的图片媒体类型，未指定时允许图片文件。 */
  imageUploadTypes?: ReadonlySet<string>;
  /**
   * 将反馈交给宿主呈现，省略时不发出通知。
   * @param notification 反馈类型与可读消息。
   * @returns 无返回值。
   */
  onNotify?: (notification: EditorNotification) => void;
}

/** 编辑器接收的正文、同步条件及编辑事件。 */
export interface TiptapEditorProps extends EditorServices {
  /** 默认为 auto，跟随主指针、悬停能力和视口宽度，显式设置时即时切换。 */
  interactionMode?: InteractionMode;
  /** 默认可编辑，关闭时仍可浏览、选择、复制和预览。 */
  editable?: boolean;
  /** 可选宿主控件，独立使用无需注入。 */
  components?: EditorComponents;
  /** 初始 Markdown，未提供时从空段落开始。 */
  defaultValue?: string;
  /** 外部同步的 Markdown，优先于初始值。 */
  serverValue?: string;
  /** 本地修改尚未确认时可暂缓应用外部正文，默认允许。 */
  canApplyExternalContent?: boolean;
  /** 追加到编辑器外层的布局类。 */
  className?: string;
  /**
   * 仅报告正文变化，模式切换和外部同步不会触发。
   * @param markdown 变更后的完整 Markdown。
   * @returns 无返回值。
   */
  onChange?: (markdown: string) => void;
  /** 默认正文布局，也可使用随弹窗伸缩的草稿布局。 */
  variant?: TiptapEditorVariant;
  /**
   * 暴露当前实例供宿主定位标题、切换焦点。
   * @param editor 已就绪的 Tiptap 实例。
   * @returns 无返回值。
   */
  onEditorReady?: (editor: Editor) => void;
}
