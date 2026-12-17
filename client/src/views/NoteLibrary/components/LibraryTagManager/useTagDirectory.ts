import { toast } from "@/components/ui/toast";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { createTagAtom, editTagsAtom, tagCatalogAtom } from "@/store/atom/tagAtom";
import { useAtomValue } from "jotai";
import { useState } from "react";
import type { NoteTagColor, NoteTagDefinition } from "@shared/note-tag-color";
import { useConfirmation } from "@/hooks/useConfirmation";

/** 与标签创建接口的名称长度约束保持一致。 */
export const MAX_TAG_NAME_LENGTH = 50;

type PaletteTarget = { kind: "single"; tagName: string } | { kind: "selection" };

interface TagSelection {
  checked: ReadonlySet<string>;
  names: string[];
  commonColor?: NoteTagColor;
  allMatched: boolean;
  partiallyMatched: boolean;
}

interface TagDirectoryState {
  status: "pending" | "success" | "error";
  busy: boolean;
  query: string;
  matches: NoteTagDefinition[];
  hasTags: boolean;
  canCreate: boolean;
  palette: PaletteTarget | { kind: "closed" };
  selection: TagSelection | null;
  search: (query: string) => void;
  retry: () => void;
  addTag: () => Promise<void>;
  toggleSelectionMode: () => void;
  toggleNames: (names: string[], checked: boolean) => void;
  togglePalette: (target: PaletteTarget) => void;
  changeColor: (names: string[], color: NoteTagColor) => Promise<void>;
  confirmRemoval: (names: string[]) => void;
}

/**
 * 全选状态只看搜索结果，实际写入还要包括本次搜索隐藏的已选标签。
 * @param tags 当前账号的全部标签。
 * @param matches 当前搜索结果。
 * @param checked 已勾选的名称，未进入多选时为空值。
 * @returns 本次操作的有效名称、统一颜色和搜索结果的勾选状态。
 */
function summarizeSelection(
  tags: NoteTagDefinition[],
  matches: NoteTagDefinition[],
  checked: ReadonlySet<string> | null,
): TagSelection | null {
  if (!checked) return null;
  const selected = tags.filter((tag) => checked.has(tag.name));
  const firstColor = selected[0]?.color;
  const matchedCount = matches.filter((tag) => checked.has(tag.name)).length;
  return {
    checked,
    names: selected.map((tag) => tag.name),
    commonColor: selected.every((tag) => tag.color === firstColor) ? firstColor : undefined,
    allMatched: matches.length > 0 && matchedCount === matches.length,
    partiallyMatched: matchedCount > 0 && matchedCount < matches.length,
  };
}

/**
 * 仅在目录打开时订阅标签并管理操作状态，弹层卸载时清理待确认的删除。
 * @param onDelete 仅向外同步删除成功的标签，以便清理筛选条件。
 * @returns 目录加载、搜索、多选、调色与写入操作。
 */
export function useTagDirectory(onDelete: (names: string[]) => void): TagDirectoryState {
  const catalog = useAtomValue(tagCatalogAtom);
  const create = useAtomValue(createTagAtom);
  const edit = useAtomValue(editTagsAtom);
  const confirm = useConfirmation();
  const [query, setQuery] = useState("");
  const [palette, setPalette] = useState<TagDirectoryState["palette"]>({ kind: "closed" });
  const [checkedNames, setCheckedNames] = useState<ReadonlySet<string> | null>(null);
  const name = query.trim();
  const normalizedName = name.toLowerCase();
  const tags = catalog.data ?? [];
  const matches = tags.filter((tag) => tag.name.toLowerCase().includes(normalizedName));
  const selection = summarizeSelection(tags, matches, checkedNames);
  const busy = create.isPending || edit.isPending;
  const canCreate =
    catalog.isSuccess &&
    name.length > 0 &&
    name.length <= MAX_TAG_NAME_LENGTH &&
    !tags.some((tag) => tag.name === name);

  /** 切换搜索范围时合上调色板并保留勾选。 */
  function search(value: string): void {
    setQuery(value);
    setPalette({ kind: "closed" });
  }

  /** 空集合代表已进入多选但尚未勾选，退出时清空本次选择。 */
  function toggleSelectionMode(): void {
    setCheckedNames((current) => (current ? null : new Set<string>()));
    setPalette({ kind: "closed" });
  }

  /** 再次点击当前标签或批量入口时关闭，否则切换到新的调色目标。 */
  function togglePalette(target: PaletteTarget): void {
    const sameTarget =
      target.kind === "selection"
        ? palette.kind === "selection"
        : palette.kind === "single" && palette.tagName === target.tagName;
    setPalette(sameTarget ? { kind: "closed" } : target);
  }

  /**
   * @returns 仅在名称可用时创建标签，失败后保留输入以便重试。
   */
  async function addTag(): Promise<void> {
    if (!canCreate || busy) return;
    const session = requireSession();
    try {
      await create.mutateAsync({ name });
      if (isCurrentSession(session)) toast.success("标签已创建");
    } catch {
      if (isCurrentSession(session)) toast.error("创建失败，请重试");
    }
  }

  /**
   * @param names 受当前勾选或全选操作影响的名称。
   * @param checked 是否加入选择。
   * @returns 仅更新本次涉及的标签，保留搜索外的勾选。
   */
  function toggleNames(names: string[], checked: boolean): void {
    setPalette({ kind: "closed" });
    setCheckedNames((previous) => {
      const next = new Set(previous);
      for (const item of names) {
        if (checked) next.add(item);
        else next.delete(item);
      }
      return next;
    });
  }

  /**
   * @param names 本次确认的标签。
   * @param color 新色组。
   * @returns 完成后同步已应用的标签色。
   */
  async function changeColor(names: string[], color: NoteTagColor): Promise<void> {
    const session = requireSession();
    try {
      const { saved, failed } = await edit.mutateAsync({ action: "color", names, color });
      if (!isCurrentSession(session)) return;
      if (failed.length) {
        if (selection) setCheckedNames(new Set(failed));
        toast.error(`已改色 ${saved.length} 项，${failed.length} 项保存失败，可重试`);
        return;
      }
      setPalette({ kind: "closed" });
      toast.success("标签颜色已更新");
    } catch {
      if (isCurrentSession(session)) toast.error("颜色保存失败，请重试");
    }
  }

  /**
   * @param names 包含当前搜索范围外的勾选项，确认后仅处理此快照。
   * @returns 打开确认框，异步提交失败时保留失败项。
   */
  function confirmRemoval(names: string[]): void {
    const session = requireSession();
    const preview = names
      .slice(0, 3)
      .map((item) => `「${item}」`)
      .join("、");
    confirm({
      title: names.length > 1 ? `删除 ${names.length} 个标签？` : "删除标签？",
      content: `${preview}${names.length > 3 ? `等 ${names.length} 项` : ""}将从标签库及所有笔记中移除，包括回收站中的笔记。`,
      danger: true,
      okText: "删除标签",
      cancelText: "取消",
      onOk: async () => {
        if (!isCurrentSession(session)) return;
        try {
          const { saved, failed } = await edit.mutateAsync({ action: "delete", names });
          if (!isCurrentSession(session)) return;
          onDelete(saved);
          if (selection) setCheckedNames(new Set(failed));
          setPalette({ kind: "closed" });
          if (failed.length)
            toast.error(`已删除 ${saved.length} 项，${failed.length} 项删除失败，可重试`);
          else toast.success("标签已删除");
        } catch (error) {
          if (isCurrentSession(session)) toast.error("删除失败，请重试");
          throw error;
        }
      },
    });
  }
  return {
    status: catalog.status,
    busy,
    query,
    matches,
    hasTags: tags.length > 0,
    canCreate,
    palette,
    selection,
    search,
    retry: () => void catalog.refetch(),
    addTag,
    toggleSelectionMode,
    toggleNames,
    togglePalette,
    changeColor,
    confirmRemoval,
  };
}
