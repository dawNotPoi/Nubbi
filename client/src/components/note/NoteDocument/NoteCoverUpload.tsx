import { IMAGE_UPLOAD_TYPES } from "@shared/image-formats";
import { uploadImage } from "@/api/fileAccess";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { DragEventHandler, ReactElement } from "react";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

type NoteCoverUploadProps = {
  onFinish?: (url: string) => void;
  onPreRender?: (previewUrl: string) => void;
};

/** 上传前校验封面的文件类型和大小。 */
const getValidationError = (file: File): string | null => {
  if (!IMAGE_UPLOAD_TYPES.has(file.type)) return "不支持该图片格式";
  if (file.size > MAX_IMAGE_SIZE) return "图片大小不能超过 5MB";
  return null;
};

/**
 * 选择图片时先提供本地预览，上传完成后再交付正式地址。
 * @param props 预览和完成时的回调。
 * @returns 封面图片上传入口。
 */
const NoteCoverUpload = ({ onFinish, onPreRender }: NoteCoverUploadProps): ReactElement => {
  /**
   * 在上传完成前读取本地文件作为临时封面。
   * @param file 用户选择的图片。
   * @returns 用于预览的本地图片地址。
   */
  const readPreview = (file: File): Promise<string> => {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (event) => {
        const fileContent = event.target?.result;
        if (typeof fileContent !== "string") {
          reject(new Error("文件读取失败"));
          return;
        }

        onPreRender?.(fileContent);
        resolve(fileContent);
      };

      reader.onerror = () => reject(reader.error ?? new Error("文件读取失败"));
      reader.readAsDataURL(file);
    });
  };

  /**
   * 校验图片并先显示本地预览，成功后交付正式封面地址。
   * @param file 本次上传的封面文件。
   * @returns 上传处理结束后完成。
   */
  const handleUpload = async (file: File): Promise<void> => {
    const validationError = getValidationError(file);
    if (validationError) {
      toast.warning(validationError);
      return;
    }

    try {
      await readPreview(file);
      const url = await uploadImage(file);
      onFinish?.(url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "图片上传失败");
    }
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
      void handleUpload(file);
    }
  };

  /**
   * 打开仅允许选择支持格式的本地文件选择器。
   * @returns 无返回值。
   */
  const getFile = () => {
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = Array.from(IMAGE_UPLOAD_TYPES).join(",");
    fileInput.onchange = (event: Event) => {
      const target = event.target as HTMLInputElement;
      const file = target.files?.[0];
      if (file) {
        void handleUpload(file);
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
