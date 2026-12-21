import { IMAGE_UPLOAD_TYPES } from "@shared/image-formats";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { DragEventHandler, ReactElement } from "react";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

type NoteCoverUploadProps = {
  onUpload: (file: File) => void;
};

/** 上传前校验封面的文件类型和大小。 */
const getValidationError = (file: File): string | null => {
  if (!IMAGE_UPLOAD_TYPES.has(file.type)) return "不支持该图片格式";
  if (file.size > MAX_IMAGE_SIZE) return "图片大小不能超过 5MB";
  return null;
};

/**
 * 选择或拖入文件后交由文档持有上传任务，切换页签不会打断上传。
 * @param props 已通过校验的文件处理回调。
 * @returns 封面图片上传入口。
 */
const NoteCoverUpload = ({ onUpload }: NoteCoverUploadProps): ReactElement => {
  /** 只在校验通过后替换上一次封面选择。 */
  const handleUpload = (file: File): void => {
    const error = getValidationError(file);
    if (error) toast.warning(error);
    else onUpload(file);
  };

  /**
   * 阻止浏览器直接打开文件，并取本批的首个文件作为封面。
   * @param event 封面区域的拖放事件。
   * @returns 无返回值。
   */
  const handleDrop: DragEventHandler<HTMLDivElement> = (event) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) {
      handleUpload(file);
    }
  };

  /**
   * 打开仅允许选择支持格式的本地文件选择器。
   * @returns 无返回值。
   */
  const getFile = (): void => {
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = Array.from(IMAGE_UPLOAD_TYPES).join(",");
    fileInput.onchange = (event: Event) => {
      const target = event.target as HTMLInputElement;
      const file = target.files?.[0];
      if (file) {
        handleUpload(file);
      }
    };
    fileInput.click();
  };

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(event) => event.preventDefault()}
      className="border-2 border-dashed border-border-button p-5 text-center"
    >
      <Button onClick={getFile}>上传图片</Button>

      <div className="mt-4">
        <span className="text-xs text-text-muted">单张图片最大 5MB</span>
      </div>
    </div>
  );
};

export default NoteCoverUpload;
