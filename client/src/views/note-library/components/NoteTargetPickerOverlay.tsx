import clsx from "clsx";
import {
  NoteTargetPickerPanel,
  type NoteTargetPickerPanelProps,
} from "@/components/note/target-picker/NoteTargetPicker";

type NoteTargetPickerOverlayProps = NoteTargetPickerPanelProps & {
  onCancel: () => void;
  open: boolean;
};

export function NoteTargetPickerOverlay({
  className,
  onCancel,
  open,
  ...panelProps
}: NoteTargetPickerOverlayProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1000]"
      onMouseDown={onCancel}
      role="presentation"
    >
      <NoteTargetPickerPanel
        {...panelProps}
        autoFocus
        className={clsx(
          "absolute left-1/2 top-24 h-[512px] max-h-[calc(100vh-128px)] w-[calc(100vw-32px)] max-w-[414px] -translate-x-1/2 rounded-panel border border-border-button shadow-soft",
          className,
        )}
        onCancel={onCancel}
        onMouseDown={(event) => event.stopPropagation()}
      />
    </div>
  );
}
