import type { NodeViewProps } from "@tiptap/react";
import { useContext, useState } from "react";
import { useEditorMode } from "../../../../editorModeContext";
import { imageViewContext } from "../../imageViewContext";
import { packImages, readImages } from "../../gallery";
import type { EditorImageOptions, ImageNodeAttrs } from "../../types";
import {
  getImageFileValidationError,
  getImageUploadPreviewUrl,
  uploadImageBatch,
} from "../../upload";

/** 正文与管理面板共享同一个当前项，列表中的临时地址仅用于显示。 */
export interface ImageSelection {
  photos: ImageNodeAttrs[];
  item: ImageNodeAttrs;
  itemIndex: number;
  gallery: boolean;
  imageSrc?: string | null;
  uploading: boolean;
  error: string | null;
  setItemIndex: (index: number) => void;
}

type ImagePanel = "actions" | "add" | "replace" | "manage" | "details";

/** 仅将图片操作交给菜单，节点属性和编辑器命令留在 Hook 内。 */
export interface ImageControls {
  mobile: boolean;
  maxFileSize?: number;
  panel: ImagePanel | null;
  setPanel: (next: ImagePanel | null) => void;
  openEditor: (open: boolean) => void;
  uploadFiles: (files: File[]) => void;
  applySources: (entries: ImageNodeAttrs[]) => boolean;
  moveImage: (to: number) => void;
  editAlt: (value: string) => void;
  removeItem: () => void;
  copyImageUrl: () => Promise<void>;
  deleteNode: () => void;
}

interface ImageBlock {
  selection: ImageSelection;
  controls: ImageControls;
  activateImage: () => void;
  previewImage: (trigger: HTMLElement) => void;
}

/**
 * 把编辑器节点转换为当前图片和可用操作，保持单图、图片集和上传占位共用同一套数据。
 * @param props 编辑器提供的节点、选区和写入方法。
 * @returns 图片读取状态、管理操作及预览入口。
 */
export function useImageBlock({
  node,
  editor,
  getPos,
  selected,
  updateAttributes,
  deleteNode,
  extension,
}: NodeViewProps): ImageBlock {
  const images = readImages(node.attrs);
  const gallery = images.length > 1;
  const src = images[0].src;
  const view = useContext(imageViewContext);
  const { mode, onUploadImage, onNotify, imageUploadTypes, editable } = useEditorMode();
  const [panel, setPanel] = useState<ImagePanel | null>(null);
  if (!editable && panel !== null) setPanel(null);
  const [position, setItemIndex] = useState(0);
  const itemIndex = Math.min(position, images.length - 1);
  const item = images[itemIndex];
  const { errorMessage, status, uploadId } = item;
  const photos = images.map((image) => ({
    ...image,
    src: getImageUploadPreviewUrl(image.uploadId) || image.src,
  }));
  const { maxFileSize } = extension.options as EditorImageOptions;
  const localPreview = status === "uploading" ? getImageUploadPreviewUrl(uploadId) : "";
  const uploading = Boolean(localPreview);
  const imageSrc = localPreview || item.src;
  const error =
    status === "error"
      ? errorMessage || "图片上传失败"
      : status === "uploading" && !uploading
        ? "上传已中断"
        : null;

  /**
   * 替换时保留原图直到上传成功，追加时按输入顺序插入占位。
   * @param entries 本批图片地址或上传占位。
   * @returns 是否有图片写入当前块。
   */
  function applySources(entries: ImageNodeAttrs[]): boolean {
    if (!entries.length || !editor.isEditable) return false;
    const next = images.slice();
    if (panel === "replace" && item) {
      const first = entries[0];
      next[itemIndex] =
        first.uploadId && item.src
          ? { ...item, uploadId: first.uploadId, status: "uploading", errorMessage: null }
          : { ...first, alt: item.alt ?? (item.src ? null : first.alt), title: item.title };
    } else if (!gallery && !src) {
      next.splice(0, 1, ...entries);
    } else {
      setItemIndex(next.length);
      next.push(...entries);
    }
    updateAttributes(packImages(next, node.attrs.galleryCaption));
    setPanel(null);
    return true;
  }

  /**
   * 整批校验完成后才创建占位，防止失败项改变当前图片位置。
   * @param files 按用户选择顺序排列的文件。
   * @returns 无返回值。
   */
  function uploadFiles(files: File[]): void {
    if (!onUploadImage || !editor.isEditable) {
      onNotify?.({ tone: "info", message: "请使用图片链接插入图片" });
      return;
    }
    const error = files
      .map((file) => getImageFileValidationError(file, maxFileSize, imageUploadTypes))
      .find(Boolean);
    if (error) {
      onNotify?.({ tone: "warning", message: error });
      return;
    }
    uploadImageBatch({ editor, files, uploadHandler: onUploadImage, apply: applySources });
  }

  /**
   * 移动整条图片数据，保留尺寸、说明及进行中的上传任务。
   * @param to 当前图片的新位置。
   * @returns 无返回值。
   */
  function moveImage(to: number): void {
    const next = images.slice();
    next.splice(to, 0, ...next.splice(itemIndex, 1));
    setItemIndex(to);
    updateAttributes(packImages(next, node.attrs.galleryCaption));
  }

  /** 移除当前项后保持有效选区，剩一张时恢复单图布局。 */
  function removeItem(): void {
    if (!item || !gallery) return;
    updateAttributes(
      packImages(
        images.filter((_, index) => index !== itemIndex),
        node.attrs.galleryCaption,
      ),
    );
    setItemIndex(Math.min(itemIndex, images.length - 2));
    setPanel(images.length > 2 ? "manage" : null);
  }

  /** 仅复制已经保存的地址。 */
  async function copyImageUrl(): Promise<void> {
    if (!item?.src) return;
    try {
      await navigator.clipboard.writeText(item.src);
      onNotify?.({ tone: "success", message: "图片链接已复制" });
    } catch {
      onNotify?.({ tone: "error", message: "复制失败" });
    }
  }

  /** 通过留白或工具选中整块，并让键盘焦点回到编辑器。 */
  function activateImage(): void {
    const pos = getPos();
    if (!selected && typeof pos === "number") editor.commands.setNodeSelection(pos);
    editor.view.focus();
  }

  /** 面板打开时保持整块的选中反馈。 */
  function openEditor(next: boolean): void {
    if (next) activateImage();
    setPanel(next ? (gallery ? "manage" : src ? "actions" : "add") : null);
  }

  /**
   * 预览跳过尚未上传的占位，并将预览位置映射回原图片索引。
   * @param trigger 关闭预览后需要恢复焦点的元素。
   * @returns 无返回值。
   */
  function previewImage(trigger: HTMLElement): void {
    const available = images.flatMap((image, position) =>
      image.src
        ? [
            {
              src: image.src,
              alt: image.alt ?? "",
              position,
            },
          ]
        : [],
    );
    const index = available.findIndex((image) => image.position === itemIndex);
    if (index >= 0)
      view?.preview(available, index, (next) => setItemIndex(available[next].position), trigger);
  }

  /**
   * 单图属性单独提交，图片集按当前索引即时同步，切换缩略图不会丢失编辑。
   * @param value 用户输入的替代文本。
   * @returns 无返回值。
   */
  function editAlt(value: string): void {
    if (!gallery) {
      updateAttributes({ alt: value.trim() || null });
      setPanel(null);
      return;
    }
    const next = images.slice();
    next[itemIndex] = { ...item, alt: value || null };
    updateAttributes(packImages(next, node.attrs.galleryCaption));
  }

  return {
    selection: { photos, item, itemIndex, gallery, imageSrc, uploading, error, setItemIndex },
    controls: {
      mobile: mode === "touch",
      maxFileSize,
      panel: editable ? panel : null,
      setPanel,
      openEditor,
      uploadFiles,
      applySources,
      moveImage,
      editAlt,
      removeItem,
      copyImageUrl,
      deleteNode,
    },
    activateImage,
    previewImage,
  };
}
