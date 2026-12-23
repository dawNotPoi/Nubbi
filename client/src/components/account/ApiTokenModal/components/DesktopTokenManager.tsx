import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import dayjs from "dayjs";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  KeyRound,
  PanelRightClose,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { ApiKeySummary } from "@shared/contracts/apiKey";
import { getTokenPermissionLabels, getTokenPurpose, PURPOSE_FILTERS, TOKEN_PURPOSES } from "../model";
import type { ApiTokenManager } from "../hooks/useApiTokenManager";
import { DesktopTokenCreation } from "./DesktopTokenCreation";
import { TokenRootId } from "./TokenRootId";

const STATUS_FILTERS = [
  { value: "all", label: "全部" },
  { value: "soon", label: "7 天内到期" },
  { value: "expired", label: "已过期" },
] as const;
type Status = (typeof STATUS_FILTERS)[number]["value"];
type SortField = "lastRequest" | "expiresAt";

/** 根据实际到期时刻判断失效，再按本地日历给出剩余天数。 */
function expiryInfo(value: ApiKeySummary["expiresAt"], now: number) {
  if (!value || !dayjs(value).isValid()) return { status: "active", label: "" };
  const due = dayjs(value);
  if (due.valueOf() <= now) return { status: "expired", label: "已过期" };
  const days = due.startOf("day").diff(dayjs(now).startOf("day"), "day");
  return days <= 7
    ? { status: "soon", label: days === 0 ? "今天到期" : days + " 天后到期" }
    : { status: "active", label: "" };
}

/** 缺失的时间保留业务含义，无法解析的历史值单独标出。 */
function displayDate(
  value: ApiKeySummary["lastRequest"],
  fallback: string,
  format = "YYYY-MM-DD HH:mm",
): string {
  if (!value) return fallback;
  return dayjs(value).isValid() ? dayjs(value).format(format) : "时间未知";
}

/** 日期空值在两个方向都放在末尾，按密钥 ID 稳定打破平局。 */
function compareTokens(
  a: ApiKeySummary,
  b: ApiKeySummary,
  field: SortField,
  ascending: boolean,
): number {
  const left = a[field] ? dayjs(a[field]).valueOf() : NaN;
  const right = b[field] ? dayjs(b[field]).valueOf() : NaN;
  if (Number.isFinite(left) !== Number.isFinite(right)) return Number.isFinite(left) ? -1 : 1;
  return (ascending ? left - right : right - left) || a.id.localeCompare(b.id);
}

/** 侧栏展示服务端返回的权限与时间，仅以掩码标识凭证。 */
function TokenDetails({
  token,
  deleting,
  onClose,
  onDelete,
}: {
  token: ApiKeySummary;
  deleting: boolean;
  onClose: () => void;
  onDelete: (token: ApiKeySummary) => void;
}): ReactElement {
  const { value, Icon, label, description } = TOKEN_PURPOSES[getTokenPurpose(token)];
  const permissions = getTokenPermissionLabels(token);
  return (
    <aside className="token-inspector" aria-label="密钥详情">
      <header>
        密钥详情
        <Button variant="ghost" size="icon-xs" aria-label="收起详情" onClick={onClose}>
          <PanelRightClose />
        </Button>
      </header>
      <div className="token-inspector-content">
        <div className="token-identity">
          <Icon aria-hidden="true" />
          <div>
            <h3>{token.name || "未命名"}</h3>
            <small>{label}</small>
          </div>
        </div>
        <dl>
          <dt>密钥</dt>
          <dd>
            <code>{token.start}••••••••</code>
          </dd>
          <dt>上次使用</dt>
          <dd>{displayDate(token.lastRequest, "尚未使用")}</dd>
          <dt>到期时间</dt>
          <dd>{displayDate(token.expiresAt, "永久")}</dd>
        </dl>
        <h4>
          <ShieldCheck aria-hidden="true" />
          访问权限
        </h4>
        <p>{value === "general" && permissions.length ? "授予的笔记权限" : description}</p>
        {value === "published-notes" && <TokenRootId id={token.metadata.rootNoteId} />}
        {permissions.length > 0 && <p>{permissions.join("、")}</p>}
      </div>
      <footer>
        <Button
          variant="ghost"
          size="sm"
          icon={<Trash2 />}
          disabled={deleting}
          onClick={() => onDelete(token)}
        >
          删除密钥
        </Button>
      </footer>
    </aside>
  );
}

interface ManagerProps {
  manager: ApiTokenManager;
  onClose: () => void;
  onDelete: (token: ApiKeySummary) => void;
}

/**
 * 保持目录滚动容器挂载，在固定窗口内切换详情并打开独立的创建弹窗。
 * @param props 当前账号的密钥控制器与关闭、删除确认动作。
 * @returns 桌面密钥管理弹窗。
 */
export function DesktopTokenManager({ manager, onClose, onDelete }: ManagerProps): ReactElement {
  const { tokens, listLoading, listError } = manager;
  const [creatingOpen, setCreatingOpen] = useState(Boolean(manager.createdKey));
  const [status, setStatus] = useState<Status>("all");
  const [purpose, setPurpose] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ field: SortField; ascending: boolean }>({
    field: "lastRequest",
    ascending: false,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const scroller = useRef<HTMLDivElement>(null);
  const activeRow = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const { visible, counts } = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const counts = { all: 0, soon: 0, expired: 0 };
    const visible = tokens
      .filter((token) => {
        if (purpose !== "all" && getTokenPurpose(token) !== purpose) return false;
        if (
          needle &&
          ![token.name || "未命名", token.start || ""].some((s) => s.toLowerCase().includes(needle))
        )
          return false;
        const bucket = expiryInfo(token.expiresAt, now).status;
        counts.all++;
        if (bucket === "soon" || bucket === "expired") counts[bucket]++;
        return status === "all" || bucket === status;
      })
      .sort((a, b) => compareTokens(a, b, sort.field, sort.ascending));
    return { visible, counts };
  }, [tokens, now, query, purpose, sort, status]);
  const inspected = visible.find((token) => token.id === selected);
  /** 筛选与排序从头浏览；单独展开详情时保留滚动位置。 */
  function resetPosition(): void {
    setSelected(null);
    if (scroller.current) scroller.current.scrollTop = 0;
  }
  /** 收起详情后将键盘焦点还给原行。 */
  function fold(): void {
    activeRow.current?.focus({ preventScroll: true });
    setSelected(null);
  }
  /** 排序列在标题上暴露读屏可识别的方向。 */
  function sortHeading(field: SortField, label: string): ReactElement {
    const active = sort.field === field;
    const Icon = !active ? ArrowUpDown : sort.ascending ? ArrowUp : ArrowDown;
    return (
      <th scope="col" aria-sort={active ? (sort.ascending ? "ascending" : "descending") : "none"}>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => {
            setSort({ field, ascending: active ? !sort.ascending : field === "expiresAt" });
            resetPosition();
          }}
        >
          {label}
          <Icon aria-hidden="true" />
        </Button>
      </th>
    );
  }

  return (
    <Modal
      open
      onCancel={onClose}
      fixedHeader
      width={886}
      initialFocus={tokens.length > 0 ? search : undefined}
      title={
        <span className="token-catalog-title">
          <KeyRound aria-hidden="true" />
          密钥管理
        </span>
      }
      className={`home-workspace token-catalog${creatingOpen ? " token-catalog-behind" : ""}`}
      bodyClassName="token-catalog-body"
      overlayClassName={creatingOpen ? "bg-transparent" : undefined}
      confirmLoading={manager.creating || manager.deletingId !== null}
      footer={null}
    >
      <DesktopTokenCreation manager={manager} open={creatingOpen} onOpenChange={setCreatingOpen} />
      <Tabs
        className="token-directory"
        value={status}
        onValueChange={(value) => {
          setStatus(value as Status);
          resetPosition();
        }}
      >
        <div className="token-tools">
          <TabsList variant="underline" aria-label="按到期状态筛选">
            {STATUS_FILTERS.map((item) => (
              <TabsTrigger key={item.value} value={item.value}>
                {item.label}
                {!listError && !listLoading && <small>{counts[item.value]}</small>}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="token-search-tools">
            <label className="token-search">
              <Search aria-hidden="true" />
              <Input
                type="search"
                ref={search}
                aria-label="搜索名称或密钥前缀"
                placeholder="搜索名称或密钥前缀"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  resetPosition();
                }}
              />
            </label>
            <Select
              value={purpose}
              options={PURPOSE_FILTERS}
              aria-label="筛选用途"
              onValueChange={(value) => {
                setPurpose(value);
                resetPosition();
              }}
            />
          </div>
        </div>
        {listError && (
          <Alert className="token-list-error" tone="error" title={listError}>
            {tokens.length > 0 && <span>以下为上次加载的密钥，数据可能尚未更新。</span>}
            <Button
              variant="outline"
              size="sm"
              disabled={listLoading}
              loading={listLoading}
              onClick={() => void manager.loadTokens()}
            >
              重试
            </Button>
          </Alert>
        )}
        <TabsContent
          value={status}
          className="token-results"
          onKeyDown={(e) => {
            if (e.key === "Escape" && inspected && !e.defaultPrevented) {
              e.stopPropagation();
              fold();
            }
          }}
        >
          <div
            className="token-table-scroll"
            ref={scroller}
            role="region"
            aria-label="滚动浏览密钥"
            tabIndex={0}
          >
            {visible.length > 0 ? (
              <table
                className={inspected ? "token-table is-inspecting" : "token-table"}
                aria-label="密钥列表"
              >
                <thead>
                  <tr>
                    <th scope="col">密钥名称</th>
                    {!inspected && (
                      <>
                        <th scope="col">用途</th>
                        {sortHeading("lastRequest", "上次使用")}
                        {sortHeading("expiresAt", "到期时间")}
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((token) => {
                    const { value, Icon, label } = TOKEN_PURPOSES[getTokenPurpose(token)];
                    const badge =
                      value === "published-notes" && !token.metadata.rootNoteId
                        ? { status: "expired", label: "已失效" }
                        : expiryInfo(token.expiresAt, now);
                    const flag = badge.label && (
                      <small className={"token-flag " + badge.status}>{badge.label}</small>
                    );
                    return (
                      <tr
                        key={token.id}
                        data-selected={token.id === inspected?.id || undefined}
                        onClick={() => setSelected(token.id)}
                      >
                        <td>
                          <button
                            type="button"
                            className="token-row"
                            aria-current={token.id === inspected?.id || undefined}
                            ref={token.id === inspected?.id ? activeRow : undefined}
                          >
                            <span>
                              <strong>{token.name || "未命名"}</strong>
                              <code>{token.start}••••</code>
                            </span>
                            {inspected && flag}
                          </button>
                        </td>
                        {!inspected && (
                          <>
                            <td>
                              <span className="token-kind">
                                <Icon aria-hidden="true" />
                                {label}
                              </span>
                            </td>
                            <td>
                              {displayDate(token.lastRequest, "尚未使用", "YYYY-MM-DD")}{" "}
                              {token.lastRequest && dayjs(token.lastRequest).isValid() && (
                                <small>{dayjs(token.lastRequest).format("HH:mm")}</small>
                              )}
                            </td>
                            <td>
                              {displayDate(token.expiresAt, "永久", "YYYY-MM-DD")} {flag}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              !listError && (
                <div className="token-list-empty" role="status">
                  {listLoading ? (
                    <>
                      <Spinner />
                      正在加载密钥…
                    </>
                  ) : tokens.length ? (
                    <>
                      <Search aria-hidden="true" />
                      <p className="token-list-empty-title">没有匹配的密钥</p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setQuery("");
                          setPurpose("all");
                          setStatus("all");
                          resetPosition();
                        }}
                      >
                        清除筛选
                      </Button>
                    </>
                  ) : (
                    <>
                      <KeyRound aria-hidden="true" />
                      <p className="token-list-empty-title">还没有密钥</p>
                      <span className="token-list-empty-hint">
                        点击右上角「新建密钥」创建接口接入凭证
                      </span>
                    </>
                  )}
                </div>
              )
            )}
          </div>
          {inspected && (
            <TokenDetails
              token={inspected}
              deleting={manager.deletingId !== null}
              onClose={fold}
              onDelete={onDelete}
            />
          )}
        </TabsContent>
      </Tabs>
    </Modal>
  );
}
