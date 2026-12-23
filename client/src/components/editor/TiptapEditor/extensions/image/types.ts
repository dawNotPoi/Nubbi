import type { ImageOptions } from "@tiptap/extension-image";
import type { EditorServices } from "../../types";

/** 图片区分未选文件、上传中、完成和失败四个阶段。 */
export type ImageStatus = "placeholder" | "uploading" | "done" | "error";

/** 仅存在于编辑器和撤销历史中的本次导入标识。 */
export interface ImageUploadId {
  readonly id: string;
}

/** 图片节点的正文属性与仅在上传过程中使用的临时信息。 */
export interface ImageNodeAttrs {
  alt?: string | null;
  errorMessage?: string | null;
  src?: string | null;
  status?: ImageStatus;
  title?: string | null;
  width?: number | null;
  height?: number | null;
  uploadId?: ImageUploadId | null;
}

/** 图片扩展允许调用方设置大小限制与可取消的上传操作。 */
export interface EditorImageOptions extends ImageOptions {
  maxFileSize?: number;
  /** 读取当前宿主能力，避免切换模式时重新注册插件。 */
  getServices: () => EditorServices;
}
