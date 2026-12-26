import type { Note } from "@/api/note";
import { Modal } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useState, type ReactElement } from "react";
import { useSaveSeries } from "./useSaveSeries";

interface NoteSeriesEditorProps {
  note: Pick<Note, "_id" | "parentId" | "meta">;
  onClose: () => void;
}

/**
 * 每次打开都以当前笔记为准，两项同时留空才移出系列。
 * @param props 要编辑的笔记和关闭面板的回调。
 * @returns 电脑端对话框或手机端底部面板。
 */
export default function NoteSeriesEditor({ note, onClose }: NoteSeriesEditorProps): ReactElement {
  const initialName = note.meta?.find((entry) => entry.key === "series")?.value;
  const initialOrder = note.meta?.find((entry) => entry.key === "seriesOrder")?.value;
  const [name, setName] = useState(typeof initialName === "string" ? initialName : "");
  const [order, setOrder] = useState(typeof initialOrder === "number" ? String(initialOrder) : "");
  const save = useSaveSeries(note);
  const trimmed = name.trim();
  const clear = !trimmed && !order;
  const valid = clear || (trimmed.length > 0 && trimmed.length <= 80 && /^[1-9]\d{0,3}$/.test(order));
  const changed = clear
    ? initialName !== undefined || initialOrder !== undefined
    : trimmed !== initialName || Number(order) !== initialOrder;

  return (
    <Modal
      open
      title="文章系列"
      width={420}
      okText={clear && changed ? "移出系列" : "保存"}
      cancelText="取消"
      onCancel={onClose}
      okButtonProps={{ disabled: !valid || !changed }}
      onOk={async () => {
        await save.mutateAsync(clear ? null : { name: trimmed, order: Number(order) });
      }}
    >
      <div className="space-y-4 text-sm text-text-primary">
        <label className="grid gap-1.5">
          系列名称
          <Input
            value={name}
            maxLength={80}
            placeholder="同一系列使用相同名称"
            disabled={save.isPending}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="grid gap-1.5">
          系列顺序
          <Input
            value={order}
            inputMode="numeric"
            placeholder="1–9999 的整数"
            disabled={save.isPending}
            onChange={(event) => setOrder(event.target.value)}
          />
        </label>
        <p className="text-text-muted">公开后，读者可以看到系列名称和顺序。清空两项即可移出系列。</p>
        {!valid && <p role="status">请填写系列名称和 1–9999 的整数顺序，或同时清空两项。</p>}
        {save.isError && <p role="alert" className="text-destructive-foreground">系列保存失败，请重试。</p>}
      </div>
    </Modal>
  );
}
