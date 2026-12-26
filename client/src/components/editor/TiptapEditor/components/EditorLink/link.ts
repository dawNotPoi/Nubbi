import type { Editor } from "@tiptap/core";

/**
 * 只处理本篇正文中的链接，跳过图表、公式等节点视图内的独立内容。
 * @param root 当前编辑器的正文根节点。
 * @param target 事件目标或光标邻接节点。
 * @param includeMedia 导航拦截也覆盖纯图片和空链接，浮条只跟随文字。
 * @returns 实际的链接元素，不属于正文时为空。
 */
export function findLink(
  root: HTMLElement,
  target: EventTarget | null,
  includeMedia = false,
): HTMLAnchorElement | null {
  const element = target instanceof Text ? target.parentElement : target;
  if (!(element instanceof Element)) return null;
  const link = element.closest("a.dn-editor__link[href]");
  if (!(link instanceof HTMLAnchorElement) || !root.contains(link)) return null;
  if (!includeMedia && !link.textContent?.trim()) return null;
  return link;
}

/**
 * 在链接边界分别检查光标两侧，兼容同一链接内夹杂粗体、斜体的情形。
 * @param editor 正在编辑的正文实例。
 * @returns 当前插入点对应的链接，失焦或划选时为空。
 */
export function caretLink(editor: Editor): HTMLAnchorElement | null {
  const { view, state } = editor;
  if (!editor.isEditable || !view.hasFocus() || !state.selection.empty) return null;
  const { from } = state.selection;
  return (
    findLink(view.dom, view.domAtPos(from, 1).node) ??
    findLink(view.dom, view.domAtPos(from, -1).node)
  );
}

/**
 * 仅补全公开文章路径，普通相对路径仍交给原有打开策略拒绝。
 * @param href 文本标记中保存的原始地址。
 * @param origin 宿主已校验的博客根地址。
 * @returns 文章的完整网址或原始链接。
 */
export function articleAddress(href: string, origin?: string): string {
  return origin && /^\/blog\/[a-zA-Z0-9-]+\/?(?:[?#]|$)/.test(href) ? origin + href : href;
}

/**
 * 以原始地址判断能否打开，避免浏览器把相对地址解析成当前工作区的绝对地址。
 * @param href 链接标记保存的地址。
 * @returns 仅允许显式网页和邮件协议。
 */
export function canOpenLink(href: string): boolean {
  try {
    const url = new URL(href);
    return url.protocol === "https:" || url.protocol === "http:" || url.protocol === "mailto:";
  } catch {
    return false;
  }
}

/**
 * 浮条和修饰键点击共用同一打开策略，拒绝不在允许列表中的目标。
 * @param href 未经浏览器相对路径补全的地址。
 * @returns 无返回值。
 */
export function openLink(href: string): void {
  if (canOpenLink(href)) window.open(href, "_blank", "noopener,noreferrer");
}

/**
 * 从悬停的锚点重新解析标记范围，避免把修改应用到上一次编辑的光标位置。
 * @param editor 当前编辑器。
 * @param anchor 用户实际操作的文字链接。
 * @param href 新地址，传入空值表示仅移除链接标记。
 * @returns 是否应用了修改。地址校验失败时不改变原选区。
 */
export function changeLink(
  editor: Editor,
  anchor: HTMLAnchorElement,
  href: string | null,
): boolean {
  if (editor.isDestroyed || !editor.isEditable || !editor.view.dom.contains(anchor)) return false;
  const { state, view } = editor;
  if (!state.selection.empty) return false;
  const start = view.posAtDOM(anchor, 0);
  const caret = state.selection.from;
  return editor
    .chain()
    .setTextSelection(start)
    .extendMarkRange("link")
    .command(({ commands, tr }) => {
      // 必须在目标范围内校验。原光标可能在禁止链接的代码块中。
      const { from, to, empty } = tr.selection;
      const applied = !empty && (href === null ? commands.unsetLink() : commands.setLink({ href }));
      if (!applied) {
        // 放弃整次事务，不把中间选区或失败的操作交给编辑器。
        tr.setMeta("preventDispatch", true);
        return false;
      }
      const next = caret >= from && caret <= to ? caret : to;
      commands.setTextSelection(next);
      return commands.focus(null, { scrollIntoView: false });
    })
    .run();
}
