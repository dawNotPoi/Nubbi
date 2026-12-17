import type { MeetingComment } from "@shared/contracts/meeting";
import Image from "@/components/ui/image";
import { Modal } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import dayjs from "dayjs";
import { MessageSquareText } from "lucide-react";
import type { ReactElement } from "react";

type MeetingCommentsModalProps = {
  open: boolean;
  title: string;
  comments: MeetingComment[];
  loading: boolean;
  onClose: () => void;
};

/**
 * 会议评论查看弹窗。
 * 加载中显示骨架屏，无评论显示空提示，有数据时按时间列出评论。
 * @param props 会议标题、评论列表、加载状态与关闭回调。
 * @returns 当前会议的评论记录弹窗。
 */
export const MeetingCommentsModal = ({
  open,
  title,
  comments,
  loading,
  onClose,
}: MeetingCommentsModalProps): ReactElement => (
  <Modal
    open={open}
    onCancel={onClose}
    showClose
    fixedHeader
    title="评论记录"
    className="home-workspace meeting-dialog"
    bodyClassName="meeting-dialog-body"
  >
    <h3 className="mb-3 text-base font-semibold wrap-anywhere">{title}</h3>
    <div aria-busy={loading}>
      {loading ? (
        <div className="space-y-4 py-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={`comment-skeleton-${i}`} className="flex gap-3">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <div className="flex-1">
                <Skeleton className="mb-2 h-4 w-1/3" />
                <Skeleton className="h-4 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : comments.length === 0 ? (
        <div className="grid justify-items-center gap-2 py-8 text-sm text-text-muted">
          <MessageSquareText size={20} aria-hidden="true" />
          暂无评论
        </div>
      ) : (
        <div className="divide-y divide-border-row">
          {comments.map((comment) => (
            <div key={comment._id} className="flex gap-3 py-3">
              <Image
                src={comment.avatar || ""}
                alt={comment.name}
                className="size-8 shrink-0 rounded-full border border-border-row object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span className="font-medium wrap-anywhere text-text-primary">
                    {comment.name || "Guest"}
                  </span>
                  <span className="text-xs text-text-muted tabular-nums">
                    {dayjs(comment.createdAt).format("MM-DD HH:mm")}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-sm text-text-primary">
                  {comment.content}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </Modal>
);
