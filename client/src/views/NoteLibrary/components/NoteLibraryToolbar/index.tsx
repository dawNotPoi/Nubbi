import WorkspacePageToolbar from "@/components/layout/workspace/WorkspacePageToolbar";
import WorkspaceSearchInput from "@/components/layout/workspace/WorkspaceSearchInput";
import { Button } from "@/components/ui/button";
import { STATUS_LABELS } from "@/lib/note/library";
import { ArrowDownUp, ChevronDown, X } from "lucide-react";
import { useEffect, useRef, type ReactElement } from "react";
import type { NoteLibraryFilterState } from "../../hooks/useNoteLibraryFilters";
import { SORT_OPTIONS } from "../../model/filterOptions";
import { NoteLibraryOptionMenu } from "../NoteLibraryOptionMenu";
import NoteTrash from "../NoteTrash";
import { NoteFilterPanel } from "./NoteFilterPanel";
import "./style.css";

type ToolbarProps = {
  filters: NoteLibraryFilterState;
  onClearSelection?: () => void;
};

/**
 * 已应用的条件在搜索框下方排列，可逐项移除或一次重置。
 * @param props 筛选条件与退出批量选择的快捷键回调。
 * @returns 桌面搜索、筛选、排序与回收站入口。
 */
export default function NoteLibraryToolbar({
  filters,
  onClearSelection,
}: ToolbarProps): ReactElement {
  const search = useRef<HTMLDivElement>(null);
  const { values, activeCount, update, resetOptions, toggleTag } = filters;
  const { statusFilter, publishedFilter, tagsFilter, filterText, sortMode } = values;

  useEffect(() => {
    /** 快捷键让位给输入法、重命名、菜单、选择器和模态框。 */
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.key !== "/" && event.key !== "Escape") return;
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      // 普通操作通知也使用 dialog 角色，展示通知期间仍应允许搜索。
      const popup = document.querySelector(
        '[role="dialog"]:not(.nubbi-toast), [role="alertdialog"], [role="menu"]',
      );
      if (popup) return;

      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }

      if (event.key === "/") {
        event.preventDefault();
        search.current?.querySelector("input")?.focus();
      } else if (onClearSelection) {
        event.preventDefault();
        onClearSelection();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClearSelection]);

  return (
    <>
      <WorkspacePageToolbar
        left={
          <div
            className="note-library__search"
            ref={search}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              if (filterText) update({ filterText: "" });
              else search.current?.querySelector("input")?.blur();
            }}
          >
            <WorkspaceSearchInput
              ariaLabel="搜索笔记"
              placeholder="搜索笔记"
              value={filterText}
              onChange={(filterText) => update({ filterText })}
            />
            {!filterText && <kbd aria-hidden="true">/</kbd>}
          </div>
        }
        right={
          <div className="note-library__tools">
            <NoteFilterPanel filters={filters} />
            <NoteLibraryOptionMenu
              label="排序"
              options={SORT_OPTIONS}
              value={sortMode}
              onValueChange={(sortMode) => update({ sortMode })}
              trigger={
                <Button size="toolbar" variant="ghost" icon={<ArrowDownUp aria-hidden="true" />}>
                  {SORT_OPTIONS.find((option) => option.value === sortMode)?.label}
                  <ChevronDown aria-hidden="true" />
                </Button>
              }
            />
            <span className="note-library__divider" aria-hidden="true" />
            <NoteTrash />
          </div>
        }
      />
      {activeCount > 0 && (
        <div className="note-library__filters" role="group" aria-label="已应用的筛选">
          {statusFilter !== "all" && (
            <FilterChip
              label={STATUS_LABELS[statusFilter]}
              onRemove={() => update({ statusFilter: "all" })}
            />
          )}
          {publishedFilter !== "all" && (
            <FilterChip
              label={publishedFilter === "published" ? "已发布" : "未发布"}
              onRemove={() => update({ publishedFilter: "all" })}
            />
          )}
          {tagsFilter.map((tag) => (
            <FilterChip key={tag} label={tag} onRemove={() => toggleTag(tag)} />
          ))}
          <Button size="xs" variant="ghost" onClick={resetOptions}>
            清除筛选
          </Button>
        </div>
      )}
    </>
  );
}

/** 每个条件提供独立且带名称的移除操作。 */
function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }): ReactElement {
  return (
    <button type="button" aria-label={"移除筛选「" + label + "」"} onClick={onRemove}>
      {label}
      <X aria-hidden="true" />
    </button>
  );
}
