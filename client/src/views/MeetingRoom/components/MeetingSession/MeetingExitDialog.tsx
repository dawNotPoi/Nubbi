import "@/components/meeting/meeting-dialog.css";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { useEffect, useRef, useState, type ReactElement } from "react";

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
  const cancelRef = useRef<HTMLButtonElement>(null);

  // 切入二次确认后将键盘焦点稳定移至取消按钮，避免误按回车直接触发离会或结束。
  useEffect(() => {
    if (!open || !confirmEnd) return;
    cancelRef.current?.focus({ preventScroll: true });
  }, [confirmEnd, open]);

  /**
   * 结束请求完成前禁止关闭，取消后再次打开从普通离会选项开始。
   * @returns 无返回值。
   */
  function cancelExit(): void {
    if (busy) return;
    setConfirmEnd(false);
    onCancel();
  }

  return (
    <Modal
      open={open}
      className="home-workspace meeting-exit-dialog meeting-sheet"
      overlayClassName="meeting-exit-backdrop"
      initialFocus={cancelRef}
      title={confirmEnd ? "确认结束所有人的会议？" : "离开会议"}
      confirmLoading={busy}
      maskClosable={!busy}
      showClose={!busy}
      onCancel={cancelExit}
      footer={
        <div className="meeting-exit-actions">
          {confirmEnd ? (
            <>
              <Button
                key="confirm-end"
                variant="destructive"
                className="meeting-exit-confirm"
                loading={busy}
                onClick={() => void onEnd()}
              >
                确认结束会议
              </Button>
              {/* 二次确认时由取消接替首步结束按钮位置，桌面与手机均防止连点误结束。 */}
              <Button
                key="cancel"
                ref={cancelRef}
                autoFocus
                variant="outline"
                disabled={busy}
                onClick={cancelExit}
              >
                取消
              </Button>
              <Button
                key="leave"
                variant="ghost"
                className="meeting-exit-cancel"
                disabled={busy}
                onClick={onLeave}
              >
                仅我离开
              </Button>
            </>
          ) : (
            <>
              <Button key="leave" variant="primary" disabled={busy} onClick={onLeave}>
                仅我离开
              </Button>
              {isHost && (
                <Button
                  key="end-all"
                  variant="destructive"
                  className="meeting-exit-end"
                  disabled={busy}
                  onClick={() => setConfirmEnd(true)}
                >
                  结束全员会议
                </Button>
              )}
              <Button
                key="cancel"
                ref={cancelRef}
                autoFocus
                variant="ghost"
                className="meeting-exit-cancel"
                disabled={busy}
                onClick={cancelExit}
              >
                取消
              </Button>
            </>
          )}
        </div>
      }
    >
      <p className="meeting-exit-desc">
        {confirmEnd
          ? "所有参会者都将断开连接，该会议不能再次加入。"
          : "仅自己离开不会结束会议，其他成员可继续交流。"}
      </p>
    </Modal>
  );
}
