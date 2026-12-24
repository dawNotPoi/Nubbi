import { newNote } from "@/api/note";
import { NubbiBrand } from "@/components/brand/NubbiBrand";
import { Header } from "@/components/layout/Header";
import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth/auth-client";
import { isCurrentSession } from "@/lib/auth/auth-navigation";
import { recentMeetingsAtom } from "@/store/atom/meetingAtom";
import { recentNoteAtom } from "@/store/atom/note/noteAtom";
import { createNoteAtom } from "@/store/atom/note/noteMutationAtom";
import { routes } from "@/utils/routes";
import { useAtomValue } from "jotai";
import { FilePenLine, Plus, Search, Upload, Video } from "lucide-react";
import { useRef, useState, type ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import { useRecentFiles } from "../../hooks/useRecentFiles";
import FileStorageBar from "../FileStorageBar";
import CreateSheet from "./CreateSheet";
import HomeSection from "./HomeSection";
import MeetingRow from "./MeetingRow";
import RecentFileRow from "./RecentFileRow";
import RecentNoteRow from "./RecentNoteRow";
import { useHomeAgenda } from "./hooks/useHomeAgenda";

const QUICK_ACTION_CLASS =
  "min-h-11 min-w-0 gap-1 rounded-panel border border-border-row bg-surface-subtle px-2 text-[13px] font-medium text-text-primary hover:bg-bg-hover focus-visible:ring-2 focus-visible:ring-focus-ring max-[360px]:px-1 max-[360px]:text-xs max-[360px]:[&_svg]:size-3.5";

/**
 * 快捷操作复用新建面板的创建动作和存储栏的文件选择器，会议表单由两端共用的页面持有。
 * @param props 打开共享会议表单的回调。
 * @returns 手机首页、最近内容和新建面板。
 */
export default function MobileHome({
  onCreateMeeting,
}: {
  onCreateMeeting: () => void;
}): ReactElement {
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();
  const owner = session?.user.id ?? "";
  const name = session?.user.name?.trim();
  const notes = useAtomValue(recentNoteAtom);
  const files = useRecentFiles();
  const meetings = useAtomValue(recentMeetingsAtom);
  const { greeting, agenda } = useHomeAgenda(meetings.data);
  const createMutation = useAtomValue(createNoteAtom);
  const canCreate = Boolean(owner) && !createMutation.isPending;
  const [createOpen, setCreateOpen] = useState(false);
  const uploadInput = useRef<HTMLInputElement>(null);

  /**
   * 新建与打开已有笔记共用同一个返回来源。
   * @param id 笔记标识。
   * @returns 无返回值。
   */
  const openNote = (id: string): void => {
    void navigate(routes.note(id), { state: { mobileReturnTo: routes.home } });
  };

  /**
   * 在根目录创建笔记。账号变化后不再接管新会话的导航或提示。
   * @returns 无返回值。
   */
  const createNote = (): void => {
    if (!canCreate || !isCurrentSession(session)) return;
    setCreateOpen(false);
    createMutation.mutate(
      { note: newNote() },
      {
        onSuccess: (created) => {
          if (isCurrentSession(session)) openNote(created._id);
        },
        onError: () => {
          if (isCurrentSession(session)) toast.error("新建笔记失败，请稍后重试");
        },
      },
    );
  };

  return (
    <div className="home-workspace min-h-full bg-canvas text-text-primary">
      <Header className="border-border-row bg-surface backdrop-blur-none">
        <div className="flex items-center gap-1">
          <NubbiBrand size="sm" className="mr-auto" />
          <MobileHeaderActionButton
            label="搜索笔记"
            icon={Search}
            onClick={() => navigate(routes.noteLib, { state: { openSearch: true } })}
          />
          <MobileHeaderActionButton
            label="新建"
            icon={Plus}
            tone="soft"
            aria-haspopup="dialog"
            aria-expanded={createOpen}
            onClick={() => setCreateOpen(true)}
          />
        </div>
      </Header>

      <div className="space-y-4 px-4 pt-5 pb-6">
        <h1 className="truncate text-xl font-semibold leading-7">
          {greeting}
          {name && `，${name}`}
        </h1>
        <div role="group" aria-label="快捷操作" className="grid grid-cols-3 gap-2 max-[360px]:gap-1.5">
          <Button
            variant="outline"
            className={QUICK_ACTION_CLASS}
            icon={<FilePenLine aria-hidden="true" className="text-text-muted" />}
            disabled={!canCreate}
            aria-busy={createMutation.isPending}
            onClick={createNote}
          >
            <span className="truncate">新建笔记</span>
          </Button>
          <Button
            variant="outline"
            className={QUICK_ACTION_CLASS}
            icon={<Video aria-hidden="true" className="text-text-muted" />}
            aria-haspopup="dialog"
            onClick={onCreateMeeting}
          >
            <span className="truncate">创建会议</span>
          </Button>
          <Button
            variant="outline"
            className={QUICK_ACTION_CLASS}
            icon={<Upload aria-hidden="true" className="text-text-muted" />}
            disabled={!owner}
            onClick={() => uploadInput.current?.click()}
          >
            <span className="truncate">上传文件</span>
          </Button>
        </div>
        <HomeSection
          title="最近笔记"
          to={routes.noteLib}
          loading={notes.isPending || notes.isFetching}
          onRetry={notes.isError ? () => void notes.refetch() : undefined}
          emptyText="暂无笔记"
        >
          {(notes.data ?? []).slice(0, 5).map((note) => (
            <RecentNoteRow
              key={note._id}
              note={note}
              owner={owner}
              avatar={session?.user.image}
              onOpen={openNote}
            />
          ))}
        </HomeSection>

        <HomeSection
          title="近期会议"
          to={routes.meetings}
          loading={meetings.isPending || meetings.isFetching}
          onRetry={meetings.isError ? () => void meetings.refetch() : undefined}
          emptyText="近期暂无会议"
        >
          {agenda.map(({ meeting, ongoing }) => (
            <MeetingRow key={meeting._id} meeting={meeting} ongoing={ongoing} />
          ))}
        </HomeSection>

        <HomeSection
          title="最近文件"
          to={routes.file}
          loading={files.isPending || files.isFetching}
          onRetry={files.isError ? () => void files.refetch() : undefined}
          emptyText="暂无文件"
          footer={<FileStorageBar inputRef={uploadInput} />}
        >
          {(files.data?.items ?? []).slice(0, 4).map((file) => (
            <RecentFileRow key={file._id} file={file} />
          ))}
        </HomeSection>
      </div>

      <CreateSheet
        open={createOpen}
        onOpenChange={setCreateOpen}
        canCreateNote={canCreate}
        onCreateNote={createNote}
        onCreateMeeting={onCreateMeeting}
      />
    </div>
  );
}
