import {
  useWorkspaceSecondaryVariant,
  type WorkspaceSecondaryVariant,
} from "@/components/layout/workspace-page/context";
import { NoteTag } from "@/components/note/NoteTag";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { TAG_STYLES } from "@/lib/note/tag-style";
import { createTagAtom, editTagsAtom, tagCatalogAtom } from "@/store/atom/tagAtom";
import { useAtomValue } from "jotai";
import { Check, Palette, Plus, Tags, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react";
import { NOTE_TAG_COLORS, type NoteTagColor } from "../../../../../shared/note-tag-color";

const COLOR_NAMES: Record<NoteTagColor, string> = {
  sky: "天蓝", emerald: "翠绿", amber: "琥珀", violet: "紫", rose: "玫瑰", orange: "橙", cyan: "青", lime: "黄绿",
};

/** @param props 工具栏外观、账号可用状态、按钮风格覆写及筛选同步回调。@returns 标签管理入口与面板。 */
export function LibraryTagManager({ compact, disabled, variant, onDelete }: {
  compact: boolean;
  disabled: boolean;
  variant?: WorkspaceSecondaryVariant;
  onDelete: (names: string[]) => void;
}): ReactElement {
  const secondaryVariant = useWorkspaceSecondaryVariant(variant);
  return <Modal title="标签管理" fixedHeader trigger={
    <Button aria-label="标签管理" disabled={disabled} icon={<Tags />}
      variant={compact ? "ghost" : secondaryVariant}
      className={compact ? undefined : "h-9 rounded-control px-3.5 font-medium"}
      size={compact ? "icon" : "lg"}>{!compact && "标签管理"}</Button>
  }><TagDirectory onDelete={onDelete} /></Modal>;
}

/** @param props 删除成功后清理当前列表筛选。@returns 当前账号的可搜索标签目录。 */
function TagDirectory({ onDelete }: { onDelete: (names: string[]) => void }): ReactElement {
  const catalog = useAtomValue(tagCatalogAtom);
  const create = useAtomValue(createTagAtom);
  const edit = useAtomValue(editTagsAtom);
  const [query, setQuery] = useState("");
  const [palette, setPalette] = useState<string | true | null>(null);
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const confirmation = useRef<ReturnType<typeof confirmDialog> | null>(null);
  useEffect(() => () => confirmation.current?.destroy(), []);
  const name = query.trim();
  const tags = catalog.data ?? [];
  const matches = tags.filter(tag => tag.name.toLowerCase().includes(name.toLowerCase()));
  const selected = tags.filter(tag => selection?.has(tag.name));
  const selectedNames = selected.map(tag => tag.name);
  const matchedSelected = matches.filter(tag => selection?.has(tag.name)).length;
  const allMatched = matches.length > 0 && matchedSelected === matches.length;
  const busy = create.isPending || edit.isPending;
  const canCreate = catalog.isSuccess && name.length > 0 && name.length <= 50 && !tags.some(tag => tag.name === name);

  /** 搜索命中完整名称时复用目录项；显式点击新建才登记。 */
  async function addTag(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!canCreate || busy) return;
    try {
      await create.mutateAsync({ name });
      toast.success("标签已创建");
    } catch {
      toast.error("创建失败，请重试");
    }
  }

  /** 只更新本次勾选范围，保留被搜索条件隐藏的选项。 */
  function toggleNames(names: string[], checked: boolean): void {
    setPalette(null);
    setSelection(previous => {
      const next = new Set(previous);
      for (const item of names) {
        if (checked) next.add(item);
        else next.delete(item);
      }
      return next;
    });
  }

  /** @param names 本次确认的标签。@param color 新色组。 */
  async function changeColor(names: string[], color: NoteTagColor): Promise<void> {
    const session = requireSession();
    try {
      const { saved, failed } = await edit.mutateAsync({ action: "color", names, color });
      if (!isCurrentSession(session)) return;
      if (failed.length) {
        if (selection) setSelection(new Set(failed));
        toast.error(`已改色 ${saved.length} 项，${failed.length} 项保存失败，可重试`);
        return;
      }
      setPalette(null);
      toast.success("标签颜色已更新");
    } catch {
      if (isCurrentSession(session)) toast.error("颜色保存失败，请重试");
    }
  }

  /** @param names 包含当前搜索范围外的勾选项，确认后仅处理此快照。 */
  function confirmRemoval(names: string[]): void {
    const session = requireSession();
    const preview = names.slice(0, 3).map(item => `「${item}」`).join("、");
    confirmation.current = confirmDialog({
      title: names.length > 1 ? `删除 ${names.length} 个标签？` : "删除标签？",
      content: `${preview}${names.length > 3 ? `等 ${names.length} 项` : ""}将从标签库及所有笔记中移除，包括回收站中的笔记。`,
      danger: true, okText: "删除标签", cancelText: "取消",
      onOk: async () => {
        if (!isCurrentSession(session)) return;
        try {
          const { saved, failed } = await edit.mutateAsync({ action: "delete", names });
          if (!isCurrentSession(session)) return;
          onDelete(saved);
          if (selection) setSelection(new Set(failed));
          setPalette(null);
          if (failed.length) toast.error(`已删除 ${saved.length} 项，${failed.length} 项删除失败，可重试`);
          else toast.success("标签已删除");
        } catch (error) {
          toast.error("删除失败，请重试");
          throw error;
        }
      },
    });
  }

  return <div>
    <div className="sticky top-0 z-10 bg-surface px-1 pt-1 pb-2">
      <form onSubmit={addTag} className="flex items-center gap-2">
        <Input aria-label="搜索或新建标签" placeholder="搜索或新建标签" value={query}
          className="tag-directory-search min-w-0 flex-1"
          onChange={event => { setQuery(event.target.value); setPalette(null); }}
          onKeyDown={event => { if (event.key === "Enter" && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) event.preventDefault(); }} />
        <Button type="submit" variant="outline" icon={<Plus />} disabled={!canCreate || busy}>新建</Button>
      </form>
      {catalog.isSuccess && <div className="mt-2 flex flex-wrap items-center gap-1">
        {selection && <>
          <label className="flex min-h-8 cursor-pointer items-center gap-2 px-1 text-xs max-md:min-h-11">
            <Checkbox aria-label="全选搜索结果" disabled={!matches.length || busy} checked={allMatched}
              indeterminate={matchedSelected > 0 && !allMatched} onCheckedChange={checked => toggleNames(matches.map(tag => tag.name), checked)} />
            全选结果
          </label>
          <span role="status" className="text-xs text-text-muted">已选 {selected.length} 项</span>
          <Button size="toolbar" variant="ghost" disabled={!selected.length || busy} aria-expanded={palette === true}
            onClick={() => setPalette(palette === true ? null : true)}>批量改色</Button>
          <Button size="toolbar" variant="ghost" disabled={!selected.length || busy}
            onClick={() => confirmRemoval(selectedNames)}>批量删除</Button>
        </>}
        <Button size="toolbar" variant="ghost" disabled={busy || !tags.length && !selection} className="ml-auto"
          onClick={() => { setSelection(selection ? null : new Set()); setPalette(null); }}>{selection ? "退出多选" : "多选"}</Button>
      </div>}
      {palette === true && selected.length > 0 && <TagPalette disabled={busy}
        color={selected.every(tag => tag.color === selected[0].color) ? selected[0].color : undefined}
        onSelect={color => void changeColor(selectedNames, color)} />}
    </div>
    {name.length > 50 && <p className="pb-2 text-sm text-text-muted">新标签名称最多 50 个字符</p>}
    {catalog.isPending ? <p role="status" className="py-5 text-center text-sm text-text-muted">正在加载标签…</p>
      : catalog.isError ? <div role="alert" className="flex items-center justify-center gap-2 py-5 text-sm">标签加载失败
        <Button variant="outline" onClick={() => void catalog.refetch()}>重试</Button></div>
      : matches.length === 0 ? <p role="status" className="py-5 text-center text-sm text-text-muted">{name ? "没有匹配的标签" : "还没有标签"}</p>
      : <ul aria-label="标签目录" className="divide-y divide-border-row">
        {matches.map(tag => <li key={tag.name} className="py-1">
          {selection ? <label className={`flex min-h-9 cursor-pointer items-center gap-3 rounded-control px-2 max-md:min-h-11 ${selection.has(tag.name) ? "bg-[var(--bg-selected)]" : "row-feedback"}`}>
            <Checkbox aria-label={`选择「${tag.name}」`} checked={selection.has(tag.name)} disabled={busy}
              onCheckedChange={checked => toggleNames([tag.name], checked)} />
            <span className="min-w-0"><NoteTag name={tag.name} /></span>
          </label> : <>
            <div className="flex min-w-0 items-center gap-1">
              <div className="min-w-0 flex-1"><NoteTag name={tag.name} /></div>
              <Button size="icon" variant="ghost" disabled={busy} aria-expanded={palette === tag.name}
                aria-label={`更改「${tag.name}」颜色`} title="更改颜色" icon={<Palette />}
                onClick={() => setPalette(palette === tag.name ? null : tag.name)} />
              <Button size="icon" variant="ghost" disabled={busy} aria-label={`删除「${tag.name}」`} title="删除标签"
                icon={<Trash2 />} onClick={() => confirmRemoval([tag.name])} />
            </div>
            {palette === tag.name && <TagPalette color={tag.color} disabled={busy}
              onSelect={color => { if (color === tag.color) setPalette(null); else void changeColor([tag.name], color); }} />}
          </>}
        </li>)}
      </ul>}
  </div>;
}

/** @param props 共用色组（混合时为空）、忙碌状态与提交动作。@returns 单项和批量通用的色板。 */
function TagPalette({ color: current, disabled, onSelect }: {
  color?: NoteTagColor; disabled: boolean; onSelect: (color: NoteTagColor) => void;
}): ReactElement {
  return <div role="group" aria-label="标签颜色" className="flex flex-wrap gap-1 py-1">
    {NOTE_TAG_COLORS.map(color => <button key={color} type="button" disabled={disabled} aria-label={COLOR_NAMES[color]}
      title={COLOR_NAMES[color]} aria-pressed={current === color}
      className={`${TAG_STYLES[color]} grid size-9 place-items-center rounded-control tool-feedback focus-visible:outline-2 focus-visible:outline-focus-ring max-md:size-11`}
      onClick={() => onSelect(color)}>
      <span className="grid size-6 place-items-center rounded-full bg-[var(--tag-bg)] text-[var(--tag-text)]">
        {current === color && <Check aria-hidden="true" className="size-4" />}
      </span>
    </button>)}
  </div>;
}
