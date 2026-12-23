import { Extension } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";

/** 标记整块移动，供撤销分组和光标滚动判断使用。 */
export const BLOCK_REORDER = "editorBlockReorder";

/** 重排前由事务自行结束上一组，下一次输入再结束重排组，不派发额外的空事务。 */
export const BlockReorderHistory = Extension.create<Record<string, never>, { moved: boolean }>({
  name: "blockReorderHistory",

  /** 将待分组状态限定在当前编辑器，模式切换不影响它。 */
  addStorage() {
    return { moved: false };
  },

  /** 同一事务附带的尾段补全仍属于移动，后续独立输入即使紧邻插入点也能单独撤销。 */
  dispatchTransaction({ transaction, next }) {
    if (transaction.docChanged) {
      if (this.storage.moved) closeHistory(transaction);
      this.storage.moved = transaction.getMeta(BLOCK_REORDER) === true;
    }
    next(transaction);
  },
});
