import { useEffect, useId, useRef, useState, type ReactElement } from "react";
import { FileText, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { TokenRootSelection } from "../hooks/useTokenRoot";
import type { TokenRootOption } from "../model";

const PAGE_SIZE = 50;

/** 长路径优先保留直接上级，选中后再显示完整路径。 */
function RootResults({
  options,
  keyword,
  select,
}: {
  options: TokenRootOption[];
  keyword: string;
  select: (id: string) => void;
}): ReactElement {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const matches = keyword
    ? options.filter(({ title, path }) => (path + " / " + title).toLowerCase().includes(keyword))
    : options;

  return (
    <div className="token-root-results">
      {matches.slice(0, limit).map(({ id, title, path }) => (
        <button
          key={id}
          type="button"
          onClick={() => select(id)}
          className="row-feedback flex min-h-12 w-full items-center gap-2 rounded-control px-3 py-1 text-left"
        >
          <FileText aria-hidden="true" className="size-4 shrink-0 text-text-subtle" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm" title={title}>
              {title}
            </span>
            <span
              dir="rtl"
              className="block truncate text-left text-xs leading-5 text-text-muted"
              title={path}
            >
              <bdi>{path}</bdi>
            </span>
          </span>
        </button>
      ))}
      {matches.length > limit && (
        <Button className="w-full" variant="ghost" onClick={() => setLimit(limit + PAGE_SIZE)}>
          显示更多
        </Button>
      )}
      {!matches.length && (
        <p role="status" className="px-3 py-4 text-center text-sm text-text-muted">
          没有匹配的目录
        </p>
      )}
    </div>
  );
}

/**
 * 标题和上级路径均可查找，搜索回车不能替用户决定授权范围。
 * @param props 当前账号可选的目录、选择动作和签发状态。
 * @returns 创建表单内的必选目录字段。
 */
export function TokenRootPicker({
  root,
  disabled,
}: {
  root: TokenRootSelection;
  disabled: boolean;
}): ReactElement {
  const id = useId();
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const { options, selected, select } = root;
  const previousId = useRef(selected?.id);
  const keyword = query.trim().toLowerCase();

  useEffect(() => {
    if (previousId.current === selected?.id) return;
    previousId.current = selected?.id;
    if (selected) change.current?.focus();
    else search.current?.focus();
  }, [selected]);

  return (
    <section className="token-root-field" aria-labelledby={id}>
      <span id={id}>授权目录</span>
      <fieldset disabled={disabled} className="min-w-0 space-y-2">
        {root.failed ? (
          <div role="alert" className="flex items-center justify-between gap-2 text-sm">
            无法加载笔记
            <Button size="sm" variant="outline" onClick={root.retry}>
              重试
            </Button>
          </div>
        ) : root.loading ? (
          <div role="status" className="flex items-center gap-2 text-sm text-text-muted">
            <Spinner /> 正在加载笔记…
          </div>
        ) : !options.length ? (
          <p role="status" className="text-sm">
            没有可用目录，请先创建一篇无密码的笔记。
          </p>
        ) : selected ? (
          <div className="flex items-center gap-2 rounded-control border border-border-row bg-bg-panel px-3 py-2">
            <FileText aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
            <span role="status" className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <strong className="block text-sm font-medium">{selected.title}</strong>
              <span className="block text-xs leading-5 text-text-muted">{selected.path}</span>
            </span>
            <Button ref={change} size="sm" variant="ghost" onClick={() => select(undefined)}>
              更换
            </Button>
          </div>
        ) : (
          <>
            <label className="relative block">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-text-subtle"
              />
              <Input
                ref={search}
                type="search"
                aria-label="查找授权目录"
                aria-describedby={id + "-hint"}
                className="pl-9"
                placeholder="搜索笔记标题或上级路径"
                autoComplete="off"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
              />
            </label>
            <RootResults key={keyword} options={options} keyword={keyword} select={select} />
          </>
        )}
        <p id={id + "-hint"} className="text-xs leading-5 text-text-muted">
          目录本身不对应用开放，授权不会公开草稿。应用可能对外展示已公开的下级笔记。
        </p>
      </fieldset>
    </section>
  );
}
