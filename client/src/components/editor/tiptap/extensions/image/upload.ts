import { IMAGE_UPLOAD_TYPES } from "../../../../../../../shared/image-formats";
import type { Editor } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import type { DImageOptions, ImageNodeAttrs, ImageUploadId } from "./types";
import { packImages, readImages } from "./gallery";

interface ImageUploadTask {
  abortController: AbortController;
  editor: Editor;
  previewUrl: string;
  size?: { width: number; height: number };
}

const imageUploadTasks = new Map<ImageUploadId, ImageUploadTask>();

// 撤销历史释放标识后，对应的本地文件也可回收。
const restoreUpload = new WeakMap<ImageUploadId, () => void>();

/**
 * 恢复撤销或重做带回的上传节点。已经上传的图片复用正式地址。
 * @param doc 应用历史事务后的文档。
 * @returns 无返回值。
 */
export function resumeHistoryUploads(doc: Node): void {
  for (const id of collectUploadIds(doc)) {
    if (!imageUploadTasks.has(id)) restoreUpload.get(id)?.();
  }
}

export const isValidImageUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

export const getImageFiles = (files: FileList | File[]) =>
  Array.from(files).filter((file) => file.type.startsWith("image/"));

export const formatImageFileSize = (size: number) => {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)}MB`;
  return `${Math.ceil(size / 1024)}KB`;
};

export const getImageFileValidationError = (
  file: File,
  maxFileSize?: number,
) => {
  if (!IMAGE_UPLOAD_TYPES.has(file.type)) return "支持 AVIF、GIF、JPEG、PNG 和 WebP 图片";
  if (maxFileSize && file.size > maxFileSize) {
    return `图片大小不能超过 ${formatImageFileSize(maxFileSize)}`;
  }

  return null;
};

/** 使用事务应用后的文档，避免误取消刚插入的图片。 */
const collectUploadIds = (doc: Node) => {
  const uploadIds = new Set<ImageUploadId>();

  doc.descendants((node) => {
    if (node.type.name !== "image") return;
    for (const image of readImages(node.attrs)) if (image.uploadId) uploadIds.add(image.uploadId);
  });

  return uploadIds;
};

const releaseUploadTask = (uploadId: ImageUploadId) => {
  const task = imageUploadTasks.get(uploadId);
  if (!task) return;

  URL.revokeObjectURL(task.previewUrl);
  imageUploadTasks.delete(uploadId);
};

const updateImageByUploadId = (
  editor: Editor,
  uploadId: ImageUploadId,
  attrs: Partial<ImageNodeAttrs>,
) => {
  if (editor.isDestroyed) return false;

  let updated = false;
  editor.state.doc.descendants((node, position) => {
    if (updated || node.type.name !== "image") return;
    const images = readImages(node.attrs);
    const index = images.findIndex(image => image.uploadId === uploadId);
    if (index < 0) return;
    images[index] = { ...images[index], ...attrs };
    editor.view.dispatch(editor.state.tr.setNodeMarkup(position, undefined,
      packImages(images, node.attrs.galleryCaption)).setMeta("addToHistory", false));
    updated = true;
  });
  return updated;
};

/**
 * 取消已脱离文档的上传；销毁编辑器时释放它的全部任务。
 * @param editor 任务所属编辑器。
 * @param doc 已应用本轮变更的文档，销毁时省略。
 * @returns 无返回值。
 */
export function cleanupImageUploads(editor: Editor, doc?: Node): void {
  let activeUploadIds: Set<ImageUploadId> | undefined;
  for (const [uploadId, task] of imageUploadTasks) {
    if (task.editor !== editor) continue;
    if (doc) {
      activeUploadIds ??= collectUploadIds(doc);
      if (activeUploadIds.has(uploadId)) continue;
    }
    task.abortController.abort();
    releaseUploadTask(uploadId);
  }
}

export const getImageUploadPreviewUrl = (uploadId?: ImageUploadId | null) => {
  if (!uploadId) return "";
  return imageUploadTasks.get(uploadId)?.previewUrl ?? "";
};

/**
 * 复用本地预览已解码的尺寸，上传完成时随正式地址一起更新。
 * @param uploadId 上传任务编号。
 * @param image 已载入的本地图片。
 * @returns 无返回值。
 */
export function rememberUploadSize(uploadId: ImageUploadId, image: HTMLImageElement): void {
  const task = imageUploadTasks.get(uploadId);
  if (task && image.naturalWidth && image.naturalHeight) {
    task.size = { width: image.naturalWidth, height: image.naturalHeight };
  }
}

/** 为已验证的文件建立上传任务，返回要一次性写入正文的占位属性。 */
function startImageUpload(
  editor: Editor,
  file: File,
  uploadHandler: NonNullable<DImageOptions["uploadHandler"]>,
): ImageNodeAttrs & { uploadId: ImageUploadId } {
  const uploadId: ImageUploadId = { id: Math.random().toString(36).slice(2) };

  /** 将已完成的结果交给当前文档，并供之后恢复的同一占位节点复用。 */
  function finish(attrs: ImageNodeAttrs): void {
    restoreUpload.set(uploadId, () => queueMicrotask(() => updateImageByUploadId(editor, uploadId, attrs)));
    updateImageByUploadId(editor, uploadId, attrs);
  }

  /** 删除占位会取消本次请求，撤销删除时用原文件发起新请求。 */
  const begin = (): void => {
    const abortController = new AbortController();
    const task: ImageUploadTask = { editor, abortController, previewUrl: URL.createObjectURL(file) };
    imageUploadTasks.set(uploadId, task);
    void Promise.resolve().then(async () => {
      if (abortController.signal.aborted) return;
      const url = await uploadHandler(file, abortController.signal);
      if (abortController.signal.aborted) return;
      if (!url) throw new Error("图片上传失败");
      finish({ width: null, height: null, ...task.size, src: url, errorMessage: null, status: "done", uploadId: null });
    }).catch((error: unknown) => {
      if (!abortController.signal.aborted) finish({
        errorMessage: error instanceof Error ? error.message : "图片上传失败，请重试",
        status: "error", uploadId: null,
      });
    }).finally(() => {
      if (imageUploadTasks.get(uploadId) === task) releaseUploadTask(uploadId);
    });
  };

  restoreUpload.set(uploadId, begin);
  begin();
  return { alt: file.name, src: null, width: null, height: null, status: "uploading", uploadId, errorMessage: null };
}

/**
 * 预先建立本批上传的占位数据，再用一次事务写入，完成顺序不会改变排列。
 * @param options 已验证的文件、上传配置和写入整批节点属性的回调。
 * @returns 是否成功将整批任务关联到正文。
 */
export function uploadImageBatch(options: {
  editor: Editor;
  files: File[];
  uploadHandler: NonNullable<DImageOptions["uploadHandler"]>;
  apply: (images: ImageNodeAttrs[]) => boolean;
}): boolean {
  const images = options.files.map(file => startImageUpload(options.editor, file, options.uploadHandler));
  if (options.apply(images)) return true;
  // 事务拒绝插入时仅取消本批，其他待提交事务可能也持有本地预览。
  for (const { uploadId } of images) {
    imageUploadTasks.get(uploadId)?.abortController.abort();
    releaseUploadTask(uploadId);
  }
  return false;
}
