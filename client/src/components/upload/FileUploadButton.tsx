import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import { useRef, type ReactElement, type RefObject } from "react";

interface FileUploadButtonProps {
  inputRef?: RefObject<HTMLInputElement | null>;
  className?: string;
  label?: string;
  variant?: "primary" | "outline" | "ghost";
  disabled?: boolean;
  onSelect: (files: File[]) => void;
}

/**
 * 触发多文件选择并透传按钮样式，供页头主操作与空态次操作共用。
 * @param props 按钮样式、文案、变体与选中文件回调。
 * @returns 带隐藏文件输入控件的上传按钮。
 */
export function FileUploadButton({
  inputRef,
  className,
  label = "上传文件",
  variant = "outline",
  disabled,
  onSelect,
}: FileUploadButtonProps): ReactElement {
  const localInput = useRef<HTMLInputElement>(null);
  const picker = inputRef ?? localInput;
  return (
    <>
      <Button
        className={className ?? "h-9 w-full rounded-control px-4 font-medium min-[430px]:w-auto"}
        disabled={disabled}
        icon={<Upload />}
        onClick={() => picker.current?.click()}
        size="lg"
        variant={variant}
      >
        {label}
      </Button>
      <input
        className="hidden"
        disabled={disabled}
        multiple
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          if (files.length > 0) onSelect(files);
          event.target.value = "";
        }}
        ref={picker}
        type="file"
      />
    </>
  );
}
