import type { Note } from "@/api/note";
import { createContext, useContext } from "react";

/** 入口只订阅创建状态和初始目录，正文变化由弹窗内部处理。 */
interface CreateNoteDialogActions {
  /** 创建请求尚未完成，用于禁用重复提交。 */
  creating: boolean;
  /** 发起新建的目录节点，用于保持悬浮侧栏展开。 */
  originId: string | null;
  /**
   * 从当前入口创建草稿。
   * @param parent 初始父笔记，首页不传。
   * @returns 无返回值。
   */
  openDraft: (parent?: Note) => void;
}

/** 各工作区独立持有新建入口，避免在跨账号的全局状态中存放笔记或回调。 */
export const CreateNoteDialogContext = createContext<CreateNoteDialogActions | null>(null);

/**
 * 从工作区取得草稿打开操作，入口自身可以随断点卸载。
 * @returns 新建笔记操作与入口状态。
 */
export function useCreateNoteDialog(): CreateNoteDialogActions {
  const dialog = useContext(CreateNoteDialogContext);
  if (!dialog) throw new Error("新建笔记入口需要位于工作区的草稿弹窗内");
  return dialog;
}
