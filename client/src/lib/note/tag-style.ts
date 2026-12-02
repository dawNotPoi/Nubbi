import type { NoteTagColor } from "../../../../shared/note-tag-color";

/** 每个目录色组共用一组标签底色与文字色。 */
export const TAG_STYLES = {
  sky: "[--tag-bg:var(--tag-sky-bg)] [--tag-text:var(--tag-sky-text)]",
  emerald: "[--tag-bg:var(--tag-emerald-bg)] [--tag-text:var(--tag-emerald-text)]",
  amber: "[--tag-bg:var(--tag-amber-bg)] [--tag-text:var(--tag-amber-text)]",
  violet: "[--tag-bg:var(--tag-violet-bg)] [--tag-text:var(--tag-violet-text)]",
  rose: "[--tag-bg:var(--tag-rose-bg)] [--tag-text:var(--tag-rose-text)]",
  orange: "[--tag-bg:var(--tag-orange-bg)] [--tag-text:var(--tag-orange-text)]",
  cyan: "[--tag-bg:var(--tag-cyan-bg)] [--tag-text:var(--tag-cyan-text)]",
  lime: "[--tag-bg:var(--tag-lime-bg)] [--tag-text:var(--tag-lime-text)]",
} satisfies Record<NoteTagColor, string>;
