import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { newNote } from "@/api/note";
import { isMarkdownFile, parseMarkdownImport } from "../model/markdownImport";
import { createNoteAtom } from "@/store/atom/note/noteMutationAtom";
import { toast } from "@/components/ui/toast";
import { useAtomValue } from "jotai";
import { useState } from "react";

type UseMarkdownNoteImportOptions = {
  owner: string;
  refetch: () => Promise<unknown>;
};

interface MarkdownNoteImport {
  importingMarkdown: boolean;
  importMarkdownFiles: (files: File[]) => Promise<void>;
}

/**
 * @param options 当前账号与目录刷新操作。
 * @returns 导入进度及文件批量导入入口。
 */
export const useMarkdownNoteImport = ({
  owner,
  refetch,
}: UseMarkdownNoteImportOptions): MarkdownNoteImport => {
  const { mutateAsync: createNote } = useAtomValue(createNoteAtom);
  const [importingMarkdown, setImportingMarkdown] = useState(false);

  /**
   * 统计每个文件的导入结果，只有成功写入时才刷新目录。
   * @param files 用户拖入或选取的文件。
   * @returns 本轮解析和导入完成。
   */
  const importMarkdownFiles = async (files: File[]): Promise<void> => {
    if (!owner) return;
    const authSession = requireSession();

    const markdownFiles = files.filter(isMarkdownFile);
    const ignoredCount = files.length - markdownFiles.length;

    if (markdownFiles.length === 0) {
      toast.warning("请选择 .md 或 .markdown 文件");
      return;
    }
    if (ignoredCount > 0) {
      toast.warning(`已忽略 ${ignoredCount} 个非 Markdown 文件`);
    }

    setImportingMarkdown(true);
    try {
      const settledResults = await Promise.allSettled(
        markdownFiles.map(async (file) => {
          const text = await file.text();
          if (!isCurrentSession(authSession)) return;
          const draft = parseMarkdownImport(file.name, text);
          const note = newNote({
            content: draft.content,
            meta: draft.meta,
            parentId: null,
            tags: draft.tags,
            title: draft.title,
          });

          await createNote({ note });
        }),
      );
      if (!isCurrentSession(authSession)) return;

      const importedCount = settledResults.filter((result) => result.status === "fulfilled").length;
      const failedCount = settledResults.length - importedCount;

      if (importedCount > 0) {
        toast.success(`已导入 ${importedCount} 篇 Markdown`);
        await refetch();
        if (!isCurrentSession(authSession)) return;
      }
      if (failedCount > 0) {
        toast.error(`${failedCount} 篇导入失败，请稍后重试`);
      }
    } finally {
      if (isCurrentSession(authSession)) setImportingMarkdown(false);
    }
  };

  return { importMarkdownFiles, importingMarkdown };
};
