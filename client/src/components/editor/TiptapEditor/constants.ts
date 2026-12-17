/** 没有可解析正文时使用的初始编辑文档。 */
export const EMPTY_DOC = {
  type: "doc" as const,
  content: [{ type: "paragraph" as const }],
};

/** 空段落的输入引导，提示可用的编辑命令。 */
export const EDITOR_PLACEHOLDER = "输入正文，或按 / 选择区块";
