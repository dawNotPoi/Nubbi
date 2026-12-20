import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useState, type ReactElement } from "react";

type MeetingExitDialogProps = {
  open: boolean;
  isHost: boolean;
  busy: boolean;
  onCancel: () => void;
  onLeave: () => void;
  onEnd: () => Promise<void>;
};

/**
 * 主持人与普通参会者的离会确认弹窗，结束所有人会议需二次确认。
 * @param props 退出、结束及等待状态。
 * @returns 不使用弹窗自动关闭行为的退出确认。
 */
export function MeetingExitDialog({
  open,
  isHost,
  busy,
  onCancel,
  onLeave,
  onEnd,
}: MeetingExitDialogProps): ReactElement {
  const [confirmEnd, setConfirmEnd] = useState(false);
  const mobile = useIsMobile();
  // 手机端让取消接替第一次点击的位置，连续轻点不会直接结束所有人的会议。
  const confirmLast = mobile && confirmEnd;

  /**
   * 结束请求完成前禁止关闭，取消后再次打开从普通离会选项开始。
   * @returns 无返回值。
   */
  function cancelExit(): void {
    if (busy) return;
    setConfirmEnd(false);
    onCancel();
  }

  const cancelButton = (
    <Button variant="outline" disabled={busy} onClick={cancelExit}>
      取消
    </Button>
  );

  return (
    <Modal
      open={open}
      className="meeting-sheet"
      fixedHeader={mobile}
      title={confirmEnd ? "确认结束所有人的会议？" : "离开会议"}
      maskClosable={!busy}
      showClose={!busy}
      onCancel={cancelExit}
    >
      <div className="space-y-4 text-sm text-text-primary md:py-4">
        <p>
          {confirmEnd
            ? "所有参会者都将断开连接，该会议不能再次加入。"
            : "仅自己离开不会结束会议，其他成员可继续交流。"}
        </p>
        <div className="flex flex-wrap gap-2 max-md:flex-col max-md:[&_button]:min-h-12">
          <Button variant="outline" disabled={busy} onClick={onLeave}>
            仅我离开
          </Button>
          {confirmLast && cancelButton}
          {isHost &&
            (confirmEnd ? (
              <Button variant="destructive" loading={busy} onClick={() => void onEnd()}>
                确认结束所有人
              </Button>
            ) : (
              <Button variant="destructive" onClick={() => setConfirmEnd(true)}>
                结束所有人…
              </Button>
            ))}
          {!confirmLast && cancelButton}
        </div>
      </div>
    </Modal>
  );
}
