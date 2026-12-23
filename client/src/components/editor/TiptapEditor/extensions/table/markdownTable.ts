import { Table } from "@tiptap/extension-table";
import type { JSONContent, MarkdownRendererHelpers } from "@tiptap/core";
import { Fragment, type Node as DocumentNode } from "@tiptap/pm/model";
import { Plugin, type Transaction } from "@tiptap/pm/state";
import { TableMap } from "@tiptap/pm/tables";

/** 将外部表格的跨行、跨列展开到原有网格，保留内容的位置。 */
function expandSpans(table: DocumentNode): DocumentNode {
  const { width, height, map } = TableMap.get(table);
  const { tableRow, tableHeader, tableCell } = table.type.schema.nodes;
  const rows: DocumentNode[] = [];
  const visited = new Set<number>();
  for (let row = 0; row < height; row++) {
    const cells: DocumentNode[] = [];
    const type = row === 0 ? tableHeader : tableCell;
    for (let column = 0; column < width; column++) {
      const offset = map[row * width + column];
      const cell = table.nodeAt(offset);
      if (
        cell &&
        !visited.has(offset) &&
        ["cell", "header_cell"].includes(cell.type.spec.tableRole)
      ) {
        cells.push(type.create({ align: cell.attrs.align }, cell.content));
        visited.add(offset);
      } else {
        cells.push(type.createAndFill()!);
      }
    }
    rows.push(tableRow.create(null, cells));
  }
  return table.type.create(null, rows);
}

/** 首行身份由位置决定，原地修正行列操作后的单元格以保留输入光标和撤销历史。 */
function normalizeTable(
  table: DocumentNode,
  position: number,
  previous: DocumentNode | null,
  tr: Transaction,
): void {
  const { tableHeader, tableCell, hardBreak, paragraph } = table.type.schema.nodes;
  const start = tr.mapping.map(position);
  const hasSpans = table.children.some(
    (row, index) =>
      row !== previous?.maybeChild(index) &&
      row.children.some((cell) => cell.attrs.colspan > 1 || cell.attrs.rowspan > 1),
  );
  if (hasSpans) {
    const expanded = expandSpans(table);
    tr.replaceWith(start, start + table.nodeSize, expanded);
    table = expanded;
    previous = null;
  }
  const header = table.firstChild!;
  const headerChanged = header !== previous?.firstChild;
  const alignments = header.children.map((cell) => cell.attrs.align);
  if (headerChanged) {
    // 新插入的首行可能没有对齐属性，沿用该列已有的第一个明确设置。
    table.forEach((row) =>
      row.forEach((cell, _offset, column) => {
        alignments[column] ??= cell.attrs.align;
      }),
    );
  }
  let sizeChange = 0;
  table.forEach((row, rowOffset, index) => {
    if (!headerChanged && row === previous?.maybeChild(index)) return;
    const type = index === 0 ? tableHeader : tableCell;
    row.forEach((cell, offset, column) => {
      const pos = start + 2 + rowOffset + offset + sizeChange;
      const align = alignments[column] ?? null;
      if (cell.type !== type || cell.attrs.colwidth || cell.attrs.align !== align) {
        tr.setNodeMarkup(pos, type, { ...cell.attrs, colwidth: null, align });
      }
      if (cell.childCount > 1) {
        // 粘贴的多段文字用单元格内换行衔接，保留各段的行内标记。
        let content = cell.firstChild!.content;
        for (let i = 1; i < cell.childCount; i++) {
          content = content.append(Fragment.from(hardBreak.create())).append(cell.child(i).content);
        }
        const joined = paragraph.create(null, content);
        tr.replaceWith(pos + 1, pos + cell.nodeSize - 1, joined);
        sizeChange += joined.nodeSize - cell.content.size;
      }
    });
  });
}

/** 用足够长的反引号包住原文，保留代码中的反引号和有意义的首尾空格。 */
function codeSpan(text: string): string {
  const runs = text.match(/`+/g) ?? [];
  const delimiter = "`".repeat(1 + runs.reduce((max, run) => Math.max(max, run.length), 0));
  const pad =
    text.startsWith("`") ||
    text.endsWith("`") ||
    (text.startsWith(" ") && text.endsWith(" ") && /[^ ]/.test(text))
      ? " "
      : "";
  return delimiter + pad + text.replace(/\|/g, "\\|") + pad + delimiter;
}

/** 单元格分隔符需转义；相邻的反斜线和竖线单独写成行内 HTML，避免表格拆列。 */
function renderCell(children: JSONContent[], helpers: MarkdownRendererHelpers): string {
  return children
    .map((block) => {
      const inline = block.content ?? [];
      const parts: string[] = [];
      let start = 0;
      inline.forEach((child, index) => {
        if (!child.text || !child.marks?.some((mark) => mark.type === "code")) return;
        parts.push(helpers.renderChildren(inline.slice(start, index)).replace(/\|/g, "\\|"));
        for (const part of child.text.split(/(\\+\|)/)) {
          if (!part) continue;
          parts.push(
            part.endsWith("\\|") ? "<code>" + part.slice(0, -1) + "&#124;</code>" : codeSpan(part),
          );
        }
        start = index + 1;
      });
      parts.push(helpers.renderChildren(inline.slice(start)).replace(/\|/g, "\\|"));
      return parts.join("");
    })
    .join("<br>");
}

/** 管道表格仅保留 Markdown 可表示的结构，区块手柄与单元格导航沿用编辑器原语。 */
export const MarkdownTable = Table.extend({
  /**
   * 把表头、分隔行和单元格按 Markdown 表格语法序列化。
   * @param node 当前表格节点。
   * @param helpers 子节点的 Markdown 序列化能力。
   * @returns 可以保存的表格文本。
   */
  renderMarkdown(node, helpers) {
    const rows = node.content ?? [];
    const header = rows[0]?.content;
    if (!header?.length) return "";
    const cells = rows.map((row) =>
      (row.content ?? []).map((cell) =>
        renderCell(cell.content ?? [], helpers).replace(/(?: {2})?\r?\n/g, "<br>"),
      ),
    );
    // 只填充列宽；单元格内部的空格属于用户输入。
    const widths = header.map(() => 3);
    for (const row of cells)
      row.forEach((text, column) => {
        widths[column] = Math.max(widths[column] ?? 3, text.length);
      });
    const lines = cells.map(
      (row) =>
        "| " + widths.map((width, column) => (row[column] ?? "").padEnd(width)).join(" | ") + " |",
    );
    const separators = widths.map((width, column) => {
      const dashes = "-".repeat(width);
      switch (header[column]?.attrs?.align) {
        case "left":
          return ":" + dashes;
        case "right":
          return dashes + ":";
        case "center":
          return ":" + dashes + ":";
        default:
          return dashes;
      }
    });
    lines.splice(1, 0, "| " + separators.join(" | ") + " |");
    return "\n" + lines.join("\n") + "\n";
  },

  /** 在表格文本块中让回车插入硬换行。 */
  addKeyboardShortcuts() {
    return {
      ...this.parent?.(),
      Enter: () =>
        this.editor.state.selection.$from.parent.isTextblock &&
        this.editor.isActive("table") &&
        this.editor.commands.setHardBreak(),
    };
  },

  /** 保留基础表格插件，仅规范化本次编辑影响的表格。 */
  addProseMirrorPlugins() {
    return [
      ...(this.parent?.() ?? []),
      new Plugin({
        /**
         * 只检查文档差异覆盖的表格，避免每次输入都遍历全文。
         * @param transactions 本轮已应用的编辑事务。
         * @param previous 编辑前的文档状态。
         * @param state 编辑后的文档状态。
         * @returns 必要的修正事务，无需修正时为 null。
         */
        appendTransaction(transactions, previous, state) {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          const from = previous.doc.content.findDiffStart(state.doc.content);
          if (from === null) return null;
          const end = previous.doc.content.findDiffEnd(state.doc.content);
          const tr = state.tr;
          state.doc.nodesBetween(
            Math.max(0, from - 1),
            Math.min(state.doc.content.size, Math.max(from, end?.b ?? from) + 1),
            (node, pos) => {
              if (node.type.name !== "table") return;
              const old = pos < previous.doc.content.size ? previous.doc.nodeAt(pos) : null;
              normalizeTable(node, pos, old?.type === node.type ? old : null, tr);
              return false;
            },
          );
          return tr.docChanged ? tr : null;
        },
      }),
    ];
  },
});
