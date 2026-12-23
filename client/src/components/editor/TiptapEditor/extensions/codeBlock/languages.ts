/** 限制同步分词与 DOM 装饰的开销，以 UTF-16 码元计，与 ProseMirror 偏移一致。 */
export const MAX_HIGHLIGHT_LENGTH = 4_000;

/** 编辑器语言菜单支持常用语法，外部笔记的其他语言标识仍可保留。 */
export const CODE_BLOCK_LANGUAGES = [
  { label: "Plain Text", value: "plaintext" },
  { label: "JavaScript", value: "javascript" },
  { label: "TypeScript", value: "typescript" },
  { label: "Python", value: "python" },
  { label: "HTML", value: "xml" },
  { label: "CSS", value: "css" },
  { label: "JSON", value: "json" },
  { label: "Bash", value: "bash" },
  { label: "Markdown", value: "markdown" },
  { label: "Mermaid", value: "mermaid" },
] as const;

/** 归一化已知别名，给选择器、着色器及 Markdown 输出共用。
 * @param language Markdown 围栏的语言标识。
 * @returns 规范语言名或纯文本标识。
 */
export const normalizeCodeBlockLanguage = (language?: string | null): string => {
  if (!language || language === "auto") {
    return "plaintext";
  }

  const normalized = language.toLowerCase();

  if (normalized === "html") return "xml";
  if (normalized === "js") return "javascript";
  if (normalized === "ts") return "typescript";
  if (normalized === "shell" || normalized === "sh" || normalized === "zsh") {
    return "bash";
  }
  if (normalized === "yml") return "yaml";
  if (normalized === "mmd") return "mermaid";

  return normalized;
};
