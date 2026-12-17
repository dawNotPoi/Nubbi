import { NoteTag } from "@/components/note/NoteTag";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Palette, Trash2 } from "lucide-react";
import type { ReactElement } from "react";
import type { NoteTagDefinition, NoteTagColor } from "@shared/note-tag-color";
import { TagPalette } from "./TagPalette";

interface TagDirectoryRowProps {
  tag: NoteTagDefinition;
  busy: boolean;
  selected: boolean;
  selecting: boolean;
  paletteOpen: boolean;
  onCheck: (checked: boolean) => void;
  onTogglePalette: () => void;
  onChangeColor: (color: NoteTagColor) => void;
  onDelete: () => void;
}

/**
 * 多选时由复选框接管整行，单项状态才展示改色和删除。
 * @param props 当前标签的展示状态和操作回调。
 * @returns 标签目录中的一行。
 */
export function TagDirectoryRow({
  tag,
  busy,
  selected,
  selecting,
  paletteOpen,
  onCheck,
  onTogglePalette,
  onChangeColor,
  onDelete,
}: TagDirectoryRowProps): ReactElement {
  return (
    <li className="py-1">
      {selecting ? (
        <label
          className={`flex min-h-9 cursor-pointer items-center gap-3 rounded-control px-2 max-md:min-h-11 ${selected ? "bg-[var(--bg-selected)]" : "row-feedback"}`}
        >
          <Checkbox
            aria-label={`选择「${tag.name}」`}
            checked={selected}
            disabled={busy}
            onCheckedChange={onCheck}
          />
          <span className="min-w-0">
            <NoteTag name={tag.name} />
          </span>
        </label>
      ) : (
        <>
          <div className="flex min-w-0 items-center gap-1">
            <div className="min-w-0 flex-1">
              <NoteTag name={tag.name} />
            </div>
            <Button
              size="icon"
              variant="ghost"
              disabled={busy}
              aria-expanded={paletteOpen}
              aria-label={`更改「${tag.name}」颜色`}
              title="更改颜色"
              icon={<Palette />}
              onClick={onTogglePalette}
            />
            <Button
              size="icon"
              variant="ghost"
              disabled={busy}
              aria-label={`删除「${tag.name}」`}
              title="删除标签"
              icon={<Trash2 />}
              onClick={onDelete}
            />
          </div>
          {paletteOpen && (
            <TagPalette
              color={tag.color}
              disabled={busy}
              onSelect={(color) => {
                if (color === tag.color) onTogglePalette();
                else onChangeColor(color);
              }}
            />
          )}
        </>
      )}
    </li>
  );
}
