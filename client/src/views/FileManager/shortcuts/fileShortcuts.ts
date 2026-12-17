import type { KeyboardEvent, KeyboardEventHandler } from "react";
import type { FileListItem } from "@shared/contracts/file";
import type { FileSelectModifiers } from "../model/file";
import type { ListBindings, RunFileAction } from "../types";

interface ShortcutActions {
  rows: FileListItem[];
  selected: FileListItem[];
  select: (id: string, keys?: FileSelectModifiers) => void;
  selectAll: () => void;
  clear: () => void;
  run: RunFileAction;
  changePreview: (step: number) => void;
  blocked: boolean;
}

/** 输入、菜单、媒体和已消费的事件交给原控件，浮层事件不得穿透列表。 */
function shouldIgnore(event: KeyboardEvent<HTMLElement>): boolean {
  const target = event.target;
  return (
    event.defaultPrevented ||
    event.nativeEvent.isComposing ||
    event.keyCode === 229 ||
    event.altKey ||
    !(target instanceof HTMLElement) ||
    !event.currentTarget.contains(target) ||
    !!target.closest(
      "input,textarea,select,a,[contenteditable]:not([contenteditable=false]),[role=menu],[role=menuitem],[role=tab],video,audio,iframe,button:not([data-name])",
    )
  );
}

/**
 * 将文件页快捷键和提示集中注入两个独立作用域。离开页面后不留下全局监听。
 * @param actions 由页面提供的选择、打开、编辑和确认入口。
 * @returns 列表和预览可选的局部事件与标签。
 */
export function createFileShortcuts(actions: ShortcutActions): {
  list: ListBindings;
  preview: { onKeyDown: KeyboardEventHandler<HTMLElement> };
} {
  const { rows, selected, select, selectAll, clear, run, changePreview } = actions;

  /** 焦点直接从该次事件所在行定位，排序或翻页后不保留旧下标。 */
  function handleList(event: KeyboardEvent<HTMLElement>): void {
    if (actions.blocked || !rows.length || shouldIgnore(event)) return;
    const target = event.target as HTMLElement;
    const id = target.closest<HTMLElement>("[data-entry]")?.dataset.entry ?? selected[0]?._id;
    const index = rows.findIndex((item) => item._id === id);
    const current = rows[index];
    const key = event.key;
    if (event.ctrlKey || event.metaKey) {
      if (key.toLowerCase() === "a" && !event.shiftKey) {
        event.preventDefault();
        selectAll();
      }
      return;
    }
    const steps: Record<string, number> = {
      Home: 0,
      End: rows.length - 1,
      ArrowUp: index - 1,
      ArrowDown: index + 1,
    };
    if (Object.prototype.hasOwnProperty.call(steps, key)) {
      event.preventDefault();
      const next = Math.min(rows.length - 1, Math.max(0, steps[key]));
      event.currentTarget.querySelectorAll<HTMLElement>("[data-entry]")[next]?.focus();
      select(rows[next]._id, { shiftKey: event.shiftKey });
      return;
    }
    if (!current || !["Enter", " ", "Delete", "Escape", "F2"].includes(key) || event.shiftKey)
      return;
    event.preventDefault();
    if (event.repeat) return;
    if (key === "Escape") clear();
    if (key === " ") select(current._id, { toggleKey: true });
    if (key === "Enter") run("open", [current]);
    if (key === "Delete" && selected.length) run("remove", selected);
    if (key === "F2" && selected.length === 1) run("rename", selected);
  }

  /** 预览只接收左右切换，不干预输入、播放器或对话框默认行为。 */
  function handlePreview(event: KeyboardEvent<HTMLElement>): void {
    if (shouldIgnore(event) || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    changePreview(event.key === "ArrowRight" ? 1 : -1);
  }

  return {
    list: { onKeyDown: handleList, hints: { rename: "F2", remove: "Delete" } },
    preview: { onKeyDown: handlePreview },
  };
}
