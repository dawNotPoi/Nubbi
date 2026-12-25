import clsx from "clsx";
import { LoaderCircle, SquarePen, Upload, Video } from "lucide-react";
import type { ReactElement } from "react";
import type { HomeAction } from "../hooks/useHomeController";

const ICONS = { note: SquarePen, meeting: Video, file: Upload };
const TILES = {
  note: "border-[var(--brand-border)] bg-[var(--entity-note-soft)] text-[var(--entity-note)]",
  meeting:
    "border-[var(--entity-meeting)]/20 bg-[var(--entity-meeting-soft)] text-[var(--entity-meeting)]",
  file: "border-[var(--entity-file)]/20 bg-[var(--entity-file-soft)] text-[var(--entity-file)]",
};

/**
 * @param props 快捷动作、提交状态与所在入口的图标槽规格。
 * @returns 使用对象语义色的图标，桌面按钮继承控件本身的颜色。
 */
export default function HomeActionIcon({
  kind,
  busy,
  tile,
}: Pick<HomeAction, "kind" | "busy"> & { tile?: "large" | "small" }): ReactElement {
  const Icon = busy ? LoaderCircle : ICONS[kind];
  if (!tile) return <Icon aria-hidden="true" />;
  return (
    <span
      className={clsx(
        "grid shrink-0 place-items-center border",
        TILES[kind],
        tile === "large" ? "size-9 rounded-control" : "size-7 rounded-compact",
      )}
    >
      <Icon
        aria-hidden="true"
        className={clsx(
          tile === "large" ? "size-[18px]" : "size-[15px]",
          busy && "motion-safe:animate-spin",
        )}
      />
    </span>
  );
}
