import type { EditorServices } from "../../types";
import type { Editor } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import type { ImageNodeAttrs, ImageUploadId } from "./types";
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

/**
 * 只接受可解析的 HTTP 或 HTTPS 图片地址。
 * @param value 用户输入的图片地址。
 * @returns 地址协议是否符合要求。
 */
export const isValidImageUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

/**
 * 按媒体类型从选择或粘贴的文件中筛出图片。
 * @param files 本次输入的文件集合。
 * @returns 按原顺序排列的图片文件。
 */
export const getImageFiles = (files: FileList | File[]): File[] =>
  Array.from(files).filter((file) => file.type.startsWith("image/"));

/**
 * 为编辑器图片大小提示选择合适的单位。
 * @param size 图片字节数。
 * @returns 带容量单位的可读大小。
 */
export const formatImageFileSize = (size: number): string => {
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)}MB`;
  return `${Math.ceil(size / 1024)}KB`;
};

/**
 * 上传前检查允许的图片格式和大小。
 * @param file 待上传的图片文件。
 * @param maxFileSize 可选的大小上限，单位为字节。
 * @param allowedTypes 宿主允许上传的图片格式。
 * @returns 可展示的错误原因，校验通过时为 null。
 */
export const getImageFileValidationError = (
  file: File,
  maxFileSize?: number,
  allowedTypes?: ReadonlySet<string>,
): string | null => {
  if (!file.type.startsWith("image/")) return "请选择图片文件";
  if (allowedTypes && !allowedTypes.has(file.type)) {
    const types = Array.from(allowedTypes, (type) => type.slice(6).toUpperCase());
    return `支持 ${types.join("、")} 图片`;
  }
  if (maxFileSize && file.size > maxFileSize) {
    return `图片大小不能超过 ${formatImageFileSize(maxFileSize)}`;
  }

  return null;
};

/** 使用事务应用后的文档，避免误取消刚插入的图片。 */
const collectUploadIds = (doc: Node): Set<ImageUploadId> => {
  const uploadIds = new Set<ImageUploadId>();

  doc.descendants((node) => {
    if (node.type.name !== "image") return;
    for (const image of readImages(node.attrs)) if (image.uploadId) uploadIds.add(image.uploadId);
  });

  return uploadIds;
};

/**
 * 节点不再引用上传任务时释放本地资源。
 * @param uploadId 要释放的任务标识。
 * @returns 无返回值。
 */
const releaseUploadTask = (uploadId: ImageUploadId): void => {
  const task = imageUploadTasks.get(uploadId);
  if (!task) return;

  URL.revokeObjectURL(task.previewUrl);
  imageUploadTasks.delete(uploadId);
};

/**
 * 按临时上传标识定位节点，避免异步完成后覆盖其他图片。
 * @param editor 所属编辑器。
 * @param uploadId 节点上的本次上传标识。
 * @param attrs 需要合并的节点属性。
 * @returns 是否找到并更新了对应节点。
 */
const updateImageByUploadId = (
  editor: Editor,
  uploadId: ImageUploadId,
  attrs: Partial<ImageNodeAttrs>,
): boolean => {
  if (editor.isDestroyed) return false;

  let updated = false;
  editor.state.doc.descendants((node, position) => {
    if (updated || node.type.name !== "image") return;
    const images = readImages(node.attrs);
    const index = images.findIndex((image) => image.uploadId === uploadId);
    if (index < 0) return;
    images[index] = { ...images[index], ...attrs };
    editor.view.dispatch(
      editor.state.tr
        .setNodeMarkup(position, undefined, packImages(images, node.attrs.galleryCaption))
        .setMeta("addToHistory", false),
    );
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

/**
 * 读取尚未完成上传的本地图片预览。
 * @param uploadId 编辑器节点持有的临时上传标识。
 * @returns 仍有效的预览地址，找不到任务时为空字符串。
 */
export const getImageUploadPreviewUrl = (uploadId?: ImageUploadId | null): string => {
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
  uploadHandler: NonNullable<EditorServices["onUploadImage"]>,
): ImageNodeAttrs & { uploadId: ImageUploadId } {
  const uploadId: ImageUploadId = { id: Math.random().toString(36).slice(2) };

  /** 将已完成的结果交给当前文档，并供之后恢复的同一占位节点复用。 */
  function finish(attrs: ImageNodeAttrs): void {
    // 先结束本地任务，避免回填事务把正常完成误认为删除占位并通知宿主取消。
    releaseUploadTask(uploadId);
    restoreUpload.set(uploadId, () =>
      queueMicrotask(() => updateImageByUploadId(editor, uploadId, attrs)),
    );
    updateImageByUploadId(editor, uploadId, attrs);
  }

  /** 删除占位会取消本次请求，撤销删除时用原文件发起新请求。 */
  const begin = (): void => {
    const abortController = new AbortController();
    const task: ImageUploadTask = {
      editor,
      abortController,
      previewUrl: URL.createObjectURL(file),
    };
    imageUploadTasks.set(uploadId, task);
    void Promise.resolve()
      .then(async () => {
        if (abortController.signal.aborted) return;
        const url = await uploadHandler(file, abortController.signal);
        if (abortController.signal.aborted) return;
        if (!url) throw new Error("图片上传失败");
        finish({
          width: null,
          height: null,
          ...task.size,
          src: url,
          errorMessage: null,
          status: "done",
          uploadId: null,
        });
      })
      .catch((error: unknown) => {
        if (!abortController.signal.aborted)
          finish({
            errorMessage: error instanceof Error ? error.message : "图片上传失败，请重试",
            status: "error",
            uploadId: null,
          });
      })
      .finally(() => {
        if (imageUploadTasks.get(uploadId) === task) releaseUploadTask(uploadId);
      });
  };

  restoreUpload.set(uploadId, begin);
  begin();
  return {
    alt: file.name,
    src: null,
    width: null,
    height: null,
    status: "uploading",
    uploadId,
    errorMessage: null,
  };
}

/**
 * 预先建立本批上传的占位数据，再用一次事务写入，完成顺序不会改变排列。
 * @param options 已验证的文件、上传配置和写入整批节点属性的回调。
 * @returns 是否成功将整批任务关联到正文。
 */
export function uploadImageBatch(options: {
  editor: Editor;
  files: File[];
  uploadHandler: NonNullable<EditorServices["onUploadImage"]>;
  apply: (images: ImageNodeAttrs[]) => boolean;
}): boolean {
  const images = options.files.map((file) =>
    startImageUpload(options.editor, file, options.uploadHandler),
  );
  if (options.apply(images)) return true;
  // 事务拒绝插入时仅取消本批，其他待提交事务可能也持有本地预览。
  for (const { uploadId } of images) {
    imageUploadTasks.get(uploadId)?.abortController.abort();
    releaseUploadTask(uploadId);
  }
  return false;
}
