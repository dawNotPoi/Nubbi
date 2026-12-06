import type { MeetingType } from "@/api/meeting";
import { isMeetingEnded } from "@/components/meeting/access";
import { DatePicker } from "@/components/ui/date-picker";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/useIsMobile";
import { CalendarDays, Check, ChevronDown, ListFilter } from "lucide-react";
import dayjs from "dayjs";
import { useEffect, useMemo, useState, type ReactElement } from "react";
import { groupAgenda, STATUS_LABELS, weekday, type AgendaStatus, type MeetingActionHandler } from "../../model/meeting-manage";
import { MeetingCard } from "./meeting-card";

type Props = { meetings: MeetingType[]; currentUserId?: string; loading: boolean; failed: boolean; refresh: () => Promise<void>;
  date: string | null; onDate: (value: string | null) => void; onAction: MeetingActionHandler; status: AgendaStatus; onStatus: (value: AgendaStatus) => void };
const STATUS_OPTIONS = Object.entries(STATUS_LABELS) as [AgendaStatus, string][];

/** @param props 当前筛选条件、真实会议与动作回调。@returns 桌面和手机共用的日期分组议程。 */
export function MeetingManageContent({ meetings, currentUserId, loading, failed, refresh, date, onDate, onAction, status, onStatus }: Props): ReactElement {
  const mobile = useIsMobile();
  const [scope, setScope] = useState<"all" | "mine">("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const agenda = useMemo(() => groupAgenda(meetings, currentUserId, scope, status, now), [meetings, currentUserId, scope, status, now]);
  const visible = date ? agenda.groups.filter(([key]) => key === date) : agenda.groups;
  const statusIcon = <><ListFilter size={15} />{STATUS_LABELS[status]}{!mobile && <ChevronDown size={12} />}</>;
  return <Tabs value={scope} onValueChange={value => setScope(value === "mine" ? "mine" : "all")}>
    <div className="meeting-toolbar"><TabsList variant="underline" activateOnFocus aria-label="会议范围">
      <TabsTrigger value="all" id="meeting-scope-all" aria-controls="meeting-agenda">全部会议</TabsTrigger>
      <TabsTrigger value="mine" id="meeting-scope-mine" aria-controls="meeting-agenda">我主持的</TabsTrigger>
    </TabsList>
    <div className="meeting-filters"><DatePicker label="选择日期" value={date} onChange={onDate} compact clearable dayNotes={agenda.dayNotes} />
      {mobile ? <><button type="button" className="meeting-status" aria-label={"筛选会议状态，" + STATUS_LABELS[status]} onClick={() => setFilterOpen(true)}>{statusIcon}</button>
        <Modal open={filterOpen} title="会议状态" onCancel={() => setFilterOpen(false)}>{STATUS_OPTIONS.map(([key, label]) =>
          <button className="meeting-sheet-action" type="button" key={key} aria-pressed={key === status} onClick={() => { onStatus(key); setFilterOpen(false); }}>
            {label}{key === status && <Check size={16} />}</button>)}</Modal></> :
        <DropdownMenu open={filterOpen} onOpenChange={setFilterOpen}><DropdownMenuTrigger className="meeting-status" aria-label={"筛选会议状态，" + STATUS_LABELS[status]}>{statusIcon}</DropdownMenuTrigger>
          <DropdownMenuContent><DropdownMenuRadioGroup value={status} onValueChange={value => onStatus(value as AgendaStatus)}>
            {STATUS_OPTIONS.map(([key, label]) => <DropdownMenuRadioItem key={key} value={key} closeOnClick>{label}</DropdownMenuRadioItem>)}
          </DropdownMenuRadioGroup></DropdownMenuContent></DropdownMenu>}
    </div></div>
    <section key={scope} id="meeting-agenda" className="meeting-agenda" role="tabpanel" aria-labelledby={"meeting-scope-" + scope} aria-busy={loading}>
      {failed && <div className="meeting-empty" role="alert"><p>会议列表加载失败</p><Button variant="outline" onClick={() => void refresh()}>重新加载</Button></div>}
      {loading ? <div className="grid gap-5 p-4">{[1,2,3].map(key => <Skeleton key={key} className="h-12 w-full" />)}</div> :
        visible.map(([key, list]) => {
          const day = dayjs(key);
          const relative = day.isSame(now, "day") ? "今天" : day.isSame(dayjs(now).add(1, "day"), "day") ? "明天" : "";
          return <section key={key} className="meeting-day"><h2><time dateTime={key}>{day.format(day.year() === dayjs(now).year() ? "M月D日" : "YYYY年M月D日")}</time>
            <span>{weekday(day)}</span>{relative && <small data-today={relative === "今天" || undefined}>{relative}</small>}<span className="meeting-day-count">{list.length} 场</span></h2>
            {list.map(item => <MeetingCard key={item._id} meeting={item} isHost={item.hostId === currentUserId} mobile={mobile} ended={isMeetingEnded(item, now)} onAction={onAction} />)}
          </section>;
        })}
      {!failed && !loading && visible.length === 0 && <div className="meeting-empty"><CalendarDays size={22} /><p>当前范围暂无会议</p>
        {date ? <Button variant="ghost" onClick={() => onDate(null)}>查看其他日期</Button> : <Button variant="ghost" onClick={() => setFilterOpen(true)}>更改状态筛选</Button>}</div>}
    </section>
  </Tabs>;
}
