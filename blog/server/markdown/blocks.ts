import type MarkdownIt from "markdown-it";
import Token from "markdown-it/lib/token.mjs";
import hljs from "highlight.js/lib/common";

const CALLOUTS = new Map([
  ["[!NOTE]", "说明"],
  ["[!TIP]", "提示"],
  ["[!IMPORTANT]", "重要"],
  ["[!WARNING]", "注意"],
  ["[!CAUTION]", "警告"],
]);

/**
 * 标记必须单独占据引用的第一行，代码、行内标记和普通段落不参与匹配。
 * @param tokens 当前文章的块级节点。
 * @param index 引用开始节点的位置。
 * @returns 无返回值。
 */
function markCallout(tokens: Token[], index: number): void {
  const start = tokens[index];
  const paragraph = tokens[index + 1];
  const children = tokens[index + 2]?.children;
  const end = tokens[index + 3];
  if (!start || paragraph?.type !== "paragraph_open" || !children || !end) return;
  const [marker, next] = children;
  if (marker?.type !== "text" || (next && !["softbreak", "hardbreak"].includes(next.type))) return;
  const label = CALLOUTS.get(marker.content.trim().toUpperCase());
  if (!label) return;
  start.attrSet("class", "callout");
  start.attrSet("data-kind", marker.content.trim().slice(2, -1).toLowerCase());
  start.content = label;
  children.splice(0, 2);
  if (!children.length) {
    paragraph.hidden = true;
    end.hidden = true;
  }
}

/**
 * 仅在列表首段插入不可修改的复选框，保留后续的加粗、链接和嵌套列表。
 * @param tokens 当前文章的块级节点。
 * @param index 列表项开始节点的位置。
 * @returns 无返回值。
 */
function markTask(tokens: Token[], index: number): void {
  const item = tokens[index];
  const children = tokens[index + 2]?.children;
  const first = children?.[0];
  if (!item || tokens[index + 1]?.type !== "paragraph_open" || !children || first?.type !== "text") return;
  const marker = first.content.match(/^\[([ xX])\](?:\s+|$)/);
  if (!marker) return;
  item.attrSet("class", "task-item");
  const checkbox = new Token("task_checkbox", "input", 0);
  checkbox.attrSet("type", "checkbox");
  checkbox.attrSet("disabled", "");
  checkbox.attrSet("aria-label", "任务状态");
  if (marker[1] !== " ") checkbox.attrSet("checked", "");
  first.content = first.content.slice(marker[0].length);
  children.unshift(checkbox);
}

/**
 * 为列表与引用添加展示信息，内容继续由默认安全渲染器处理。
 * @param tokens 仅属于当前文章的语法树。
 * @returns 无返回值。
 */
export function prepareBlocks(tokens: Token[]): void {
  for (const [index, token] of tokens.entries()) {
    if (token.type === "blockquote_open") markCallout(tokens, index);
    if (token.type === "list_item_open") markTask(tokens, index);
  }
}

/**
 * 只高亮声明了语言的已知代码，无法识别时输出已转义的源码。图表渲染由浏览器按需接管。
 * @param token 围栏或缩进代码块。
 * @param escapeHtml 解析器提供的转义函数。
 * @returns 带复制操作与键盘滚动区域的代码块。
 */
function renderCode(token: Token, escapeHtml: (value: string) => string): string {
  const info = token.info.trim().split(/\s+/, 1)[0] || "";
  const language = /^[\w.+#-]+$/.test(info) ? info.toLowerCase() : "text";
  const diagram = language === "mermaid" && !/%%\s*\{|^\s*---\s*$/m.test(token.content);
  const code = hljs.getLanguage(language)
    ? hljs.highlight(token.content, { language, ignoreIllegals: true }).value
    : escapeHtml(token.content);
  return [
    `<div class="code-block"${diagram ? " data-mermaid" : ""}>`,
    `<div class="code-toolbar"><span>${language}</span><button type="button" data-copy>复制</button></div>`,
    `<pre tabindex="0"><code class="hljs language-${language}">${code}</code></pre>`,
    diagram ? "<div data-diagram></div>" : "",
    "</div>\n",
  ].join("");
}

/**
 * 让宽表格和代码块独立滚动，避免长文在手机上撑开页面。
 * @param md 博客专用的 Markdown 解析器。
 * @returns 无返回值。
 */
export function installBlockRules(md: MarkdownIt): void {
  const rules = md.renderer.rules;
  rules.table_open = () => '<div class="table-scroll" tabindex="0"><table>\n';
  rules.table_close = () => "</table></div>\n";
  rules.fence = (tokens, index) => renderCode(tokens[index], md.utils.escapeHtml);
  rules.code_block = rules.fence;
  rules.blockquote_open = (tokens, index, options, _env, renderer) => {
    const start = renderer.renderToken(tokens, index, options);
    const label = tokens[index]?.content;
    return label ? `${start}<p class="callout-title">${md.utils.escapeHtml(label)}</p>` : start;
  };
}
