import "@/components/meeting/meeting-dialog.css";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { TriangleAlert } from "lucide-react";
import type { ReactElement } from "react";
import type { MediaSnapshot } from "../../media/mediaState";
import type { MediaToggleKind } from "../../types";

type DeviceErrorKind = MediaToggleKind | "screen";

const DEVICE_ERROR_ORDER: readonly DeviceErrorKind[] = [
  "audio",
  "video",
  "screen",
];

const DEVICE_ERROR_TITLES: Record<DeviceErrorKind, string> = {
  audio: "麦克风无法开启",
  video: "摄像头无法开启",
  screen: "屏幕共享失败",
};

type DeviceErrorDialogProps = {
  errors: MediaSnapshot["errors"];
  onDismiss: (kind: DeviceErrorKind) => void;
};

/**
 * 在会中通过独立弹窗承接麦克风、摄像头或屏幕共享报错，与网络连接提示解耦。
 * @param props 本地媒体错误映射表及关闭清理回调。
 * @returns 存在设备错误时展示的提示弹窗，无错误时返回空节点。
 */
export function DeviceErrorDialog({
  errors,
  onDismiss,
}: DeviceErrorDialogProps): ReactElement | null {
  const activeKind = DEVICE_ERROR_ORDER.find((kind) => Boolean(errors[kind]));
  if (!activeKind) return null;

  const message = errors[activeKind];
  const title = DEVICE_ERROR_TITLES[activeKind];

  return (
    <Modal
      open
      fixedHeader
      title={title}
      className="home-workspace meeting-dialog"
      bodyClassName="meeting-dialog-body"
      onCancel={() => onDismiss(activeKind)}
      footer={
        <div className="meeting-dialog-actions">
          <Button variant="primary" onClick={() => onDismiss(activeKind)}>
            知道了
          </Button>
        </div>
      }
    >
      <div className="flex items-start gap-3 text-sm leading-relaxed text-text-primary">
        <span
          aria-hidden="true"
          className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-control bg-[var(--signal-warning-bg)] text-[var(--signal-warning-text)]"
        >
          <TriangleAlert className="size-4" />
        </span>
        <p className="min-w-0 flex-1 break-words text-text-muted">{message}</p>
      </div>
    </Modal>
  );
}
