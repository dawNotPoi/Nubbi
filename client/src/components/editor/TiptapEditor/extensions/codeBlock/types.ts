import type { CodeBlockOptions as BaseOptions } from "@tiptap/extension-code-block";

/** 保留基础代码块的键盘行为，支持显示复制成功反馈。 */
export interface CodeBlockOptions extends BaseOptions {
  onCopy?: (content: string) => void;
}
