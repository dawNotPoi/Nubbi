import type { Meeting } from "@/api/meeting";
import WorkspacePageToolbar from "@/components/layout/workspace/WorkspacePageToolbar";
import { DatePicker } from "@/components/ui/date-picker";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { SheetRow } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/useIsMobile";
import { CalendarDays, Check, ListFilter, X } from "lucide-react";
import dayjs from "dayjs";
import { useId, useMemo, useState, type ReactElement } from "react";
import {
  groupAgenda,
  STATUS_LABELS,
  weekday,
  type AgendaStatus,
  type MeetingActionHandler,
} from "../../model/meetingAgenda";
import { MeetingCard } from "./MeetingCard";

type Props = {
  meetings: Meeting[];
  currentUserId?: string;
  now: number;
  loading: boolean;
  failed: boolean;
  refresh: () => Promise<void>;
  date: string | null;
  onDate: (value: string | null) => void;
  onAction: MeetingActionHandler;
  status: AgendaStatus;
  onStatus: (value: AgendaStatus) => void;
};
const STATUS_OPTIONS = Object.entries(STATUS_LABELS) as [AgendaStatus, string][];

/**
 * @param props 当前筛选条件、真实会议与动作回调。
 * @returns 桌面和手机共用的日期分组议程。
 */
export function MeetingAgendaContent({
  meetings,
  currentUserId,
  now,
  loading,
  failed,
  refresh,
  date,
  onDate,
  onAction,
  status,
  onStatus,
}: Props): ReactElement {
  const mobile = useIsMobile();
  const [scope, setScope] = useState<"all" | "mine">("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const statusGroup = useId();
  const agenda = useMemo(
    () => groupAgenda(meetings, currentUserId, scope, status, now),
    [meetings, currentUserId, scope, status, now],
  );
  const visible = date ? agenda.groups.filter(([key]) => key === date) : agenda.groups;
  const filtered = Boolean(date) || scope === "mine" || status === "ended";
  const emptyHint = filtered
    ? "可调整筛选条件或切换状态查看"
    : mobile
      ? "点击右上角「+」创建新会议"
      : "点击右上角「创建会议」安排新日程";
  const scopeTabs = (
    <TabsList variant="underline" activateOnFocus aria-label="会议范围">
      <TabsTrigger value="all" id="meeting-scope-all" aria-controls="meeting-agenda">
        全部会议
      </TabsTrigger>
      <TabsTrigger value="mine" id="meeting-scope-mine" aria-controls="meeting-agenda">
        我主持的
      </TabsTrigger>
    </TabsList>
  );
  const filters = (
    <div className="meeting-filters" data-has-date={Boolean(date) || undefined}>
      {!mobile && (
        <fieldset className="meeting-status-options">
          <legend className="sr-only">会议状态</legend>
          {(["upcoming", "ended", "all"] as const).map((key) => (
            <label key={key}>
              <input
                type="radio"
                name={statusGroup}
                value={key}
                checked={status === key}
                onChange={() => onStatus(key)}
              />
              <span>{STATUS_LABELS[key]}</span>
            </label>
          ))}
        </fieldset>
      )}
      <DatePicker
        label="选择日期"
        value={date}
        onChange={onDate}
        compact
        clearable
        dayNotes={agenda.dayNotes}
      />
      {mobile && (
        <>
          {date && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="清除日期"
              onClick={() => onDate(null)}
            >
              <X aria-hidden="true" />
            </Button>
          )}
          <Button
            variant="ghost"
            className="meeting-status"
            aria-label={"筛选会议状态，" + STATUS_LABELS[status]}
            aria-expanded={filterOpen}
            aria-haspopup="dialog"
            onClick={() => setFilterOpen(true)}
          >
            <ListFilter aria-hidden="true" />
            {STATUS_LABELS[status]}
          </Button>
          <Modal
            open={filterOpen}
            fixedHeader
            title="会议状态"
            className="meeting-dialog"
            onCancel={() => setFilterOpen(false)}
          >
            {STATUS_OPTIONS.map(([key, label]) => (
              <SheetRow
                key={key}
                aria-pressed={key === status}
                className="justify-between aria-pressed:bg-bg-selected aria-pressed:font-medium"
                onClick={() => {
                  onStatus(key);
                  setFilterOpen(false);
                }}
              >
                {label}
                {key === status && <Check aria-hidden="true" />}
              </SheetRow>
            ))}
          </Modal>
        </>
      )}
    </div>
  );

  return (
    <Tabs
      className="meeting-scope"
      value={scope}
      onValueChange={(value) => setScope(value === "mine" ? "mine" : "all")}
    >
      {mobile ? (
        <div className="meeting-toolbar">
          {scopeTabs}
          {filters}
        </div>
      ) : (
        <WorkspacePageToolbar className="meeting-toolbar" left={scopeTabs} right={filters} />
      )}
      <section
        key={scope}
        id="meeting-agenda"
        className="meeting-agenda"
        role="tabpanel"
        aria-labelledby={"meeting-scope-" + scope}
        aria-busy={loading}
      >
        {failed && (
          <div className="workspace-page__empty" role="alert">
            <p>会议加载失败</p>
            <Button variant="outline" onClick={() => void refresh()}>
              重试
            </Button>
          </div>
        )}
        {loading ? (
          <div className="grid gap-5 p-4">
            {[1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          visible.map(([key, list]) => {
            const day = dayjs(key);
            const relative = day.isSame(now, "day")
              ? "今天"
              : day.isSame(dayjs(now).add(1, "day"), "day")
                ? "明天"
                : "";
            const month = day.format(day.year() === dayjs(now).year() ? "M月" : "YYYY年M月");
            return (
              <section key={key} className="meeting-day">
                <h2>
                  <time dateTime={key}>
                    {mobile ? (
                      month + day.format("D日")
                    ) : (
                      <>
                        <span className="meeting-month">{month}</span>
                        <span className="meeting-day-number">
                          {day.format("DD")}
                          <span className="sr-only">日</span>
                        </span>
                      </>
                    )}
                  </time>
                  <span>{weekday(day)}</span>
                  {relative && (
                    <small data-today={relative === "今天" || undefined}>{relative}</small>
                  )}
                  <span className="meeting-day-count">{list.length} 场</span>
                </h2>
                <div className="meeting-day-rows">
                  {list.map((item) => (
                    <MeetingCard
                      key={item._id}
                      meeting={item}
                      isHost={item.hostId === currentUserId}
                      mobile={mobile}
                      now={now}
                      onAction={onAction}
                    />
                  ))}
                </div>
              </section>
            );
          })
        )}
        {!failed && !loading && visible.length === 0 && (
          <div className="workspace-page__empty" role="status">
            <CalendarDays aria-hidden="true" />
            <p>{filtered ? "未找到匹配结果" : "暂无会议"}</p>
            <span className="workspace-page__empty-hint">{emptyHint}</span>
            {date ? (
              <Button variant="outline" onClick={() => onDate(null)}>
                清除日期
              </Button>
            ) : mobile ? (
              <Button variant="outline" onClick={() => setFilterOpen(true)}>
                筛选状态
              </Button>
            ) : status !== "all" ? (
              <Button variant="outline" onClick={() => onStatus("all")}>
                查看全部状态
              </Button>
            ) : (
              scope === "mine" && (
                <Button variant="outline" onClick={() => setScope("all")}>
                  查看全部会议
                </Button>
              )
            )}
          </div>
        )}
      </section>
    </Tabs>
  );
}
