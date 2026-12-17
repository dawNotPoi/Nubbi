import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";
import type { ReactElement } from "react";
import { TagDirectoryRow } from "./TagDirectoryRow";
import { TagPalette } from "./TagPalette";
import { MAX_TAG_NAME_LENGTH, useTagDirectory } from "./useTagDirectory";

/**
 * @param props 删除成功后清理当前列表筛选。
 * @returns 当前账号的可搜索标签目录。
 */
export function TagDirectory({ onDelete }: { onDelete: (names: string[]) => void }): ReactElement {
  const {
    query,
    status,
    search,
    busy,
    addTag,
    canCreate,
    retry,
    matches,
    selection,
    toggleNames,
    changeColor,
    hasTags,
    toggleSelectionMode,
    palette,
    togglePalette,
    confirmRemoval,
  } = useTagDirectory(onDelete);
  const batchPaletteOpen = palette.kind === "selection";
  return (
    <div>
      <div className="sticky top-0 z-10 bg-surface px-1 pt-1 pb-2">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void addTag();
          }}
          className="flex items-center gap-2"
        >
          <Input
            aria-label="搜索或新建标签"
            placeholder="搜索或新建标签"
            value={query}
            className="tag-directory-search min-w-0 flex-1"
            onChange={(event) => search(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
              )
                event.preventDefault();
            }}
          />
          <Button type="submit" variant="outline" icon={<Plus />} disabled={!canCreate || busy}>
            新建
          </Button>
        </form>
        {status === "success" && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {selection && (
              <>
                <label className="flex min-h-8 cursor-pointer items-center gap-2 px-1 text-xs max-md:min-h-11">
                  <Checkbox
                    aria-label="全选搜索结果"
                    disabled={!matches.length || busy}
                    checked={selection.allMatched}
                    indeterminate={selection.partiallyMatched}
                    onCheckedChange={(checked) =>
                      toggleNames(
                        matches.map((tag) => tag.name),
                        checked,
                      )
                    }
                  />
                  全选结果
                </label>
                <span role="status" className="text-xs text-text-muted">
                  已选 {selection.names.length} 项
                </span>
                <Button
                  size="toolbar"
                  variant="ghost"
                  disabled={!selection.names.length || busy}
                  aria-expanded={batchPaletteOpen}
                  onClick={() => togglePalette({ kind: "selection" })}
                >
                  批量改色
                </Button>
                <Button
                  size="toolbar"
                  variant="ghost"
                  disabled={!selection.names.length || busy}
                  onClick={() => confirmRemoval(selection.names)}
                >
                  批量删除
                </Button>
              </>
            )}
            <Button
              size="toolbar"
              variant="ghost"
              disabled={busy || (!hasTags && !selection)}
              className="ml-auto"
              onClick={toggleSelectionMode}
            >
              {selection ? "退出多选" : "多选"}
            </Button>
          </div>
        )}
        {batchPaletteOpen && selection && selection.names.length > 0 && (
          <TagPalette
            disabled={busy}
            color={selection.commonColor}
            onSelect={(color) => void changeColor(selection.names, color)}
          />
        )}
      </div>
      {query.trim().length > MAX_TAG_NAME_LENGTH && (
        <p className="pb-2 text-sm text-text-muted">新标签名称最多 {MAX_TAG_NAME_LENGTH} 个字符</p>
      )}
      {status === "pending" ? (
        <p role="status" className="py-5 text-center text-sm text-text-muted">
          正在加载标签…
        </p>
      ) : status === "error" ? (
        <div role="alert" className="flex items-center justify-center gap-2 py-5 text-sm">
          标签加载失败
          <Button variant="outline" onClick={retry}>
            重试
          </Button>
        </div>
      ) : matches.length === 0 ? (
        <p role="status" className="py-5 text-center text-sm text-text-muted">
          {query.trim() ? "没有匹配的标签" : "还没有标签"}
        </p>
      ) : (
        <ul aria-label="标签目录" className="divide-y divide-border-row">
          {matches.map((tag) => (
            <TagDirectoryRow
              key={tag.name}
              tag={tag}
              busy={busy}
              selected={selection?.checked.has(tag.name) ?? false}
              selecting={selection !== null}
              paletteOpen={palette.kind === "single" && palette.tagName === tag.name}
              onCheck={(checked) => toggleNames([tag.name], checked)}
              onTogglePalette={() => togglePalette({ kind: "single", tagName: tag.name })}
              onChangeColor={(color) => void changeColor([tag.name], color)}
              onDelete={() => confirmRemoval([tag.name])}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
