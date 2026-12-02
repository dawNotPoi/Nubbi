import type { Editor } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import type { DImageOptions, ImageNodeAttrs } from "./types";
import { packImages, readImages } from "./gallery";

interface ImageUploadTask {
  abortController: AbortController;
  editor: Editor;
  previewUrl: string;
  size?: { width: number; height: number };
}

const imageUploadTasks = new Map<string, ImageUploadTask>();

const createUploadId = () =>
  `image-upload-${Date.now()}-${Math.random().toString(36).slice(2)}`;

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
  if (!file.type.startsWith("image/")) return "请选择图片文件";
  if (maxFileSize && file.size > maxFileSize) {
    return `图片大小不能超过 ${formatImageFileSize(maxFileSize)}`;
  }

  return null;
};

/** 使用事务应用后的文档，避免误取消刚插入的图片。 */
const collectUploadIds = (doc: Node) => {
  const uploadIds = new Set<string>();

  doc.descendants((node) => {
    if (node.type.name !== "image") return;
    for (const image of readImages(node.attrs)) if (image.uploadId) uploadIds.add(image.uploadId);
  });

  return uploadIds;
};

const releaseUploadTask = (uploadId: string) => {
  const task = imageUploadTasks.get(uploadId);
  if (!task) return;

  URL.revokeObjectURL(task.previewUrl);
  imageUploadTasks.delete(uploadId);
};

const updateImageByUploadId = (
  editor: Editor,
  uploadId: string,
  attrs: Partial<ImageNodeAttrs>,
) => {
  if (editor.isDestroyed || editor.view.isDestroyed) return false;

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
 * 仅在本编辑器有上传任务时查找被删除的占位块。
 * @param editor 任务所属编辑器。
 * @param doc 已应用本轮变更的文档。
 * @returns 无返回值。
 */
export const cleanupDetachedUploadTasks = (editor: Editor, doc: Node): void => {
  let activeUploadIds: Set<string> | undefined;
  imageUploadTasks.forEach((task, uploadId) => {
    if (task.editor !== editor) return;
    activeUploadIds ??= collectUploadIds(doc);
    if (activeUploadIds.has(uploadId)) return;

    task.abortController.abort();
    releaseUploadTask(uploadId);
  });
};

export const cleanupEditorUploadTasks = (editor: Editor) => {
  imageUploadTasks.forEach((task, uploadId) => {
    if (task.editor !== editor) return;

    task.abortController.abort();
    releaseUploadTask(uploadId);
  });
};

export const getImageUploadPreviewUrl = (uploadId?: string | null) => {
  if (!uploadId) return "";
  return imageUploadTasks.get(uploadId)?.previewUrl ?? "";
};

/**
 * 复用本地预览已解码的尺寸，上传完成时随正式地址一起更新。
 * @param uploadId 上传任务编号。
 * @param image 已载入的本地图片。
 * @returns 无返回值。
 */
export function rememberUploadSize(uploadId: string, image: HTMLImageElement): void {
  const task = imageUploadTasks.get(uploadId);
  if (task && image.naturalWidth && image.naturalHeight) {
    task.size = { width: image.naturalWidth, height: image.naturalHeight };
  }
}

export const cancelImageUpload = (uploadId?: string | null, editor?: Editor) => {
  if (!uploadId) return;

  const task = imageUploadTasks.get(uploadId);
  if (editor && task?.editor !== editor) return;

  task?.abortController.abort();
  releaseUploadTask(uploadId);
};

/**
 * 创建本地预览并开始上传，节点变更由调用方写入当前事务。
 * @param options 图片文件、编辑器、上传方法及写入节点属性的回调。
 * @returns 是否成功建立上传任务。
 */
export const startImageUpload = ({
  editor,
  file,
  maxFileSize,
  uploadHandler,
  applyAttributes,
}: {
  editor: Editor;
  file: File;
  maxFileSize?: number;
  uploadHandler?: DImageOptions["uploadHandler"];
  applyAttributes: (attrs: Partial<ImageNodeAttrs>) => boolean;
}): boolean => {
  if (!uploadHandler) return false;
  if (getImageFileValidationError(file, maxFileSize)) return false;

  const uploadId = createUploadId();
  const abortController = new AbortController();
  const previewUrl = URL.createObjectURL(file);

  imageUploadTasks.set(uploadId, { abortController, editor, previewUrl });

  const nextAttrs: Partial<ImageNodeAttrs> = {
    alt: file.name,
    width: null,
    height: null,
    errorMessage: null,
    src: null,
    status: "uploading",
    uploadId,
  };

  if (!applyAttributes(nextAttrs)) {
    abortController.abort();
    releaseUploadTask(uploadId);
    return false;
  }

  void uploadHandler(file, abortController.signal)
    .then((url) => {
      if (abortController.signal.aborted) return;
      if (!url) throw new Error("图片上传失败");
      if (editor.isDestroyed || editor.view.isDestroyed) return;

      updateImageByUploadId(editor, uploadId, {
        width: null,
        height: null,
        ...imageUploadTasks.get(uploadId)?.size,
        errorMessage: null,
        src: url,
        status: "done",
        uploadId: null,
      });
    })
    .catch((error) => {
      if (abortController.signal.aborted) return;
      if (editor.isDestroyed || editor.view.isDestroyed) return;

      updateImageByUploadId(editor, uploadId, {
        errorMessage:
          error instanceof Error ? error.message : "图片上传失败，请重试",
        status: "error",
        uploadId: null,
      });
    })
    .finally(() => {
      releaseUploadTask(uploadId);
    });

  return true;
};

/**
 * 预先建立本批上传的占位数据，再用一次事务写入，完成顺序不会改变排列。
 * @param options 已验证的文件、上传配置和写入整批节点属性的回调。
 * @returns 是否成功将整批任务关联到正文。
 */
export function uploadImageBatch(options: {
  editor: Editor;
  files: File[];
  maxFileSize?: number;
  uploadHandler?: DImageOptions["uploadHandler"];
  apply: (images: ImageNodeAttrs[]) => boolean;
}): boolean {
  const images: ImageNodeAttrs[] = [];
  const started = options.files.length > 0 && options.files.every(file => startImageUpload({
    ...options, file, applyAttributes: attrs => { images.push(attrs); return true; },
  }));
  if (started && options.apply(images)) return true;
  for (const image of images) cancelImageUpload(image.uploadId, options.editor);
  return false;
}
