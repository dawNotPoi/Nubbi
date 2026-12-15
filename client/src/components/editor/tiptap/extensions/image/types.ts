import type { ImageOptions } from "@tiptap/extension-image";

export type ImageStatus = "placeholder" | "uploading" | "done" | "error";

/** 仅存在于编辑器和撤销历史中的本次导入标识。 */
export interface ImageUploadId { readonly id: string }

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

export interface DImageOptions extends ImageOptions {
  maxFileSize?: number;
  uploadHandler?: (file: File, signal?: AbortSignal) => Promise<string>;
}
