import type { SuggestionOptions, SuggestionProps } from "@tiptap/suggestion";
import { BookOpen } from "lucide-react";
import type { EditorServices } from "../../types";
import type { SuggestionItem } from "./suggestions";

type ArticleOptions = Omit<SuggestionOptions<SuggestionItem>, "editor">;

/**
 * 让普通链接标记承担 Markdown 往返。检测匹配范围仍在光标前，避免慢请求替换错段落。
 * @param article 已由公开搜索确认的标识与标题。
 * @param query 本次搜索词。
 * @returns 仅替换触发文本的编辑器命令。
 */
function articleItem(article: { id: string; title: string }, query: string): SuggestionItem {
  return {
    ...article,
    group: "引用公开文章",
    keywords: "",
    icon: <BookOpen size={18} />,
    command: ({ editor, range }) => {
      if (editor.isDestroyed || !editor.isEditable) return;
      const { selection, doc } = editor.state;
      if (!selection.empty || selection.from !== range.to) return;
      if (doc.textBetween(range.from, range.to) !== `@${query}`) return;
      editor
        .chain()
        .focus()
        .insertContentAt(range, {
          type: "text",
          text: article.title,
          marks: [{ type: "link", attrs: { href: `/blog/${article.id}` } }],
        })
        .unsetMark("link")
        .run();
    },
  };
}

/**
 * 仅对主动输入的触发词查询，避免打开含 @ 的旧笔记或在邮箱中移动光标时外发文本。
 * @param getServices 获取当前宿主的公开文章来源。
 * @returns 每个编辑器独立的检索规则、请求状态与反馈。
 */
export function articleSuggestions(getServices: () => EditorServices): {
  options: ArticleOptions;
  message: (props: SuggestionProps<SuggestionItem>) => string;
} {
  let failed = false;
  return {
    options: {
      char: "@",
      allowedPrefixes: null,
      decorationClass: "dn-editor__article-match",
      debounce: 180,
      allow: ({ editor, state, range }) => {
        if (!getServices().articles || !editor.isEditable || !editor.isFocused) return false;
        const start = state.doc.resolve(range.from);
        if (start.parent.type.spec.code || !start.parent.type.allowsMarkType(state.schema.marks.link))
          return false;
        if (start.nodeAfter?.marks.some((mark) => mark.type.spec.code || mark.type.name === "link"))
          return false;
        const before = start.nodeBefore?.text ?? "";
        if (/[\w.+%/@-]$/u.test(before)) return false;
        const query = state.doc.textBetween(range.from + 1, range.to);
        return query.length <= 100 && !/[\\/:?#@]/u.test(query);
      },
      items: async ({ query, signal }) => {
        const articles = getServices().articles;
        if (!articles) return [];
        failed = false;
        try {
          const results = await articles.search(query, signal);
          return results.map((article) => articleItem(article, query));
        } catch {
          if (!signal.aborted) failed = true;
          return [];
        }
      },
    },
    message: ({ loading, query }) => {
      if (loading) return "正在搜索公开文章…";
      if (failed) return "暂时无法搜索公开文章";
      return query ? "没有匹配的公开文章" : "暂无公开文章";
    },
  };
}
