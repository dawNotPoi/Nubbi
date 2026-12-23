import type { Meeting } from "@/api/meeting";
import { Button } from "@/components/ui/button";
import { SheetRow, SheetSeparator } from "@/components/ui/sheet";
import { routes } from "@/utils/routes";
import { Link2, MessageSquareText, Trash2, Video } from "lucide-react";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import type { MeetingActionHandler } from "../../model/meetingAgenda";

type MobileMeetingActionsProps = {
  meeting: Meeting;
  isHost: boolean;
  ended: boolean;
  onAction: MeetingActionHandler;
  onClose: () => void;
};

/**
 * 把入会入口和主持人的危险操作分开，权限判断与删除确认仍交给议程。
 * @param props 当前会议、主持身份、结束状态与议程动作。
 * @returns 手机会议详情面板中可用的操作。
 */
export default function MobileMeetingActions({
  meeting,
  isHost,
  ended,
  onAction,
  onClose,
}: MobileMeetingActionsProps): ReactElement {
  return (
    <div className="mt-5">
      {!ended && (
        <>
          <Button className="mb-2 h-12 w-full text-[15px]" variant="primary" asChild>
            <Link
              to={routes.meeting(meeting._id)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
            >
              <Video aria-hidden="true" />
              进入会议
            </Link>
          </Button>
          <SheetRow onClick={() => onAction("invite", meeting)}>
            <Link2 aria-hidden="true" />
            邀请参会
          </SheetRow>
        </>
      )}
      {isHost && (
        <>
          <SheetRow onClick={() => onAction("comments", meeting)}>
            <MessageSquareText aria-hidden="true" />
            评论记录
          </SheetRow>
          <SheetSeparator />
          <SheetRow
            className="text-[var(--danger-text)] [&>svg]:text-current"
            onClick={() => onAction("delete", meeting)}
          >
            <Trash2 aria-hidden="true" />
            删除会议
          </SheetRow>
        </>
      )}
      {ended && !isHost && (
        <Button variant="outline" className="h-12 w-full" onClick={onClose}>
          关闭
        </Button>
      )}
    </div>
  );
}
