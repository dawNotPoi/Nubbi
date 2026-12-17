import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBackdrop,
  DialogPopup,
  DialogPortal,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Trash2 } from "lucide-react";
import { useRef, type ReactElement } from "react";
import { useSearchParams } from "react-router-dom";
import StandaloneTrash from "./StandaloneTrash";
import TrashPanel from "./TrashPanel";
import "./style.css";

/**
 * 面板开关只更新查询参数，后方的目录、搜索与选择保持挂载。
 * @param props 是否显示原独立回收站页面。
 * @returns 独立回收站或工具栏入口与按需挂载的桌面面板。
 */
export default function NoteTrash({ standalone = false }: { standalone?: boolean }): ReactElement {
  const panel = useRef<HTMLDivElement>(null);
  const [params, setParams] = useSearchParams();
  if (standalone) return <StandaloneTrash />;

  /** 兼容直接访问链接，同时保留页面携带的其他参数。 */
  const setOpen = (open: boolean): void => {
    const next = new URLSearchParams(params);
    if (open) next.set("trash", "1");
    else next.delete("trash");
    setParams(next, { replace: true, preventScrollReset: true });
  };

  return (
    <Dialog open={params.get("trash") === "1"} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="ghost" size="toolbar" icon={<Trash2 aria-hidden="true" />} />}
      >
        回收站
      </DialogTrigger>
      <DialogPortal>
        <DialogBackdrop className="note-trash__backdrop" />
        <DialogPopup ref={panel} className="note-trash" initialFocus={panel} tabIndex={-1}>
          <TrashPanel />
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
