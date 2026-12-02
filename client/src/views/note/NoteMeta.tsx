import type { Note, UpdateNotePropertiesInput } from "@/api/note";
import NoteTags from "@/components/note/document/NoteTags";
import type { ReactElement } from "react";

/**
 * 笔记属性入口与文档标题区共用标签编辑交互。
 * @param props 笔记、显示模式与属性更新回调。
 * @returns 已选标签或空状态的添加入口。
 */
export default function NoteMeta({ data, className, mode = "tags", onUpdate }: {
  data: Note;
  className?: string;
  mode?: "tags" | "trigger";
  onUpdate: (properties: UpdateNotePropertiesInput) => void;
}): ReactElement | null {
  if (mode === "tags" && !data.tags.length) return null;
  return <NoteTags data={data} className={className} onUpdate={onUpdate} />;
}
