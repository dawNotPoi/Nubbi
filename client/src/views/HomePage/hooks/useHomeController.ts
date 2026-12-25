import { newNote, type Note } from "@/api/note";
import { useCreateNoteDialog } from "@/components/note/createNoteDialogContext";
import { toast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth/auth-client";
import { isCurrentSession } from "@/lib/auth/auth-navigation";
import { recentMeetingsAtom } from "@/store/atom/meetingAtom";
import { recentNoteAtom } from "@/store/atom/note/noteAtom";
import { createNoteAtom } from "@/store/atom/note/noteMutationAtom";
import { routes } from "@/utils/routes";
import type { FileEntryItem } from "@shared/contracts/file";
import type { UseQueryResult } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { selectHomeAgenda, type AgendaItem } from "../model/homeAgenda";
import { useHomeClock } from "./useHomeClock";
import { useHomeFileUpload } from "./useHomeFileUpload";
import { useRecentFiles } from "./useRecentFiles";

/** 首页分区始终保留可见数据，后台重试只影响提示条。 */
export interface HomeSectionState<T> {
  items: T[];
  loading: boolean;
  retry?: () => void;
  retrying: boolean;
}

/** 真实快捷操作，双端仅新建笔记流程不同。 */
export interface HomeAction {
  kind: "note" | "meeting" | "file";
  label: string;
  onClick: () => void;
  disabled: boolean;
  busy?: boolean;
  dialog?: boolean;
}

/** 由页面持有的查询、展示状态及操作，两端切换不改变订阅顺序。 */
export interface HomeController {
  phase: "resolving" | "launchpad" | "active";
  owner: string;
  avatar?: string | null;
  now: number;
  greeting: string;
  notes: HomeSectionState<Note>;
  meetings: HomeSectionState<AgendaItem>;
  files: HomeSectionState<FileEntryItem>;
  upload: ReturnType<typeof useHomeFileUpload>;
  actions: HomeAction[];
}

/**
 * 首次未决时统一占位，后台刷新只在失败时提供重试。
 * @param query 分区主查询。
 * @param items 当前可见条目。
 * @param resolving 是否仍在判断首页阶段。
 * @returns 分区内容与加载、重试状态。
 */
function sectionState<T>(
  query: Pick<UseQueryResult, "isPending" | "isFetching" | "isError" | "refetch">,
  items: T[],
  resolving: boolean,
): HomeSectionState<T> {
  return {
    items,
    loading: resolving || (query.isPending && !items.length),
    retry: query.isError ? () => void query.refetch() : undefined,
    retrying: query.isFetching,
  };
}

/**
 * 三项主查询在所有阶段常驻。未决阶段统一显示骨架，避免先返回的空列表闪现。
 * @param mobile 是否使用手机端直接创建根笔记流程。
 * @param onCreateMeeting 打开跨布局保留的会议表单。
 * @returns 两端共享的首页状态与真实业务动作。
 */
export function useHomeController(mobile: boolean, onCreateMeeting: () => void): HomeController {
  const { data: session } = authClient.useSession();
  const owner = session?.user.id ?? "";
  const notes = useAtomValue(recentNoteAtom);
  const meetings = useAtomValue(recentMeetingsAtom);
  const files = useRecentFiles();
  const now = useHomeClock(meetings.data);
  const visibleNotes = notes.data?.slice(0, 5) ?? [];
  const agenda = useMemo(() => selectHomeAgenda(meetings.data, now), [meetings.data, now]);
  const visibleFiles = files.data?.items.slice(0, 5) ?? [];
  const active =
    visibleNotes.length > 0 ||
    agenda.length > 0 ||
    visibleFiles.length > 0 ||
    notes.isError ||
    meetings.isError ||
    files.isError;
  const allEmpty =
    Boolean(owner) &&
    notes.isSuccess &&
    meetings.isSuccess &&
    files.isSuccess &&
    notes.isFetched &&
    meetings.isFetched &&
    files.isFetched &&
    !visibleNotes.length &&
    !agenda.length &&
    !files.data.items.length;
  const phase = active ? "active" : allEmpty ? "launchpad" : "resolving";
  const resolving = phase === "resolving";
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? "早上好" : hour < 18 ? "下午好" : "晚上好";
  const name = session?.user.name?.trim();
  const navigate = useNavigate();
  const upload = useHomeFileUpload(session);
  const draft = useCreateNoteDialog();
  const create = useAtomValue(createNoteAtom);
  const creating = mobile ? create.isPending : draft.creating;

  /**
   * 桌面沿用本地草稿，手机新建成功后才进入编辑器。
   * @returns 无返回值，创建结果由表单或变更回调处理。
   */
  function createNote(): void {
    if (creating || !isCurrentSession(session)) return;
    if (!mobile) {
      draft.openDraft();
      return;
    }
    create.mutate(
      { note: newNote() },
      {
        onSuccess: (created) => {
          if (!isCurrentSession(session)) return;
          void navigate(routes.note(created._id), { state: { mobileReturnTo: routes.home } });
        },
        onError: () => {
          if (isCurrentSession(session)) toast.error("新建笔记失败，请稍后重试");
        },
      },
    );
  }

  return {
    phase,
    owner,
    now,
    upload,
    avatar: session?.user.image,
    greeting: name ? `${greeting}，${name}` : greeting,
    notes: sectionState(notes, visibleNotes, resolving),
    meetings: sectionState(meetings, agenda, resolving),
    files: sectionState(files, visibleFiles, resolving),
    actions: [
      {
        kind: "note",
        label: "新建笔记",
        onClick: createNote,
        disabled: !owner || creating,
        busy: creating,
        dialog: !mobile,
      },
      {
        kind: "meeting",
        label: "创建会议",
        onClick: onCreateMeeting,
        disabled: !owner,
        dialog: true,
      },
      { kind: "file", label: "上传文件", onClick: upload.openFilePicker, disabled: !owner },
    ],
  };
}
