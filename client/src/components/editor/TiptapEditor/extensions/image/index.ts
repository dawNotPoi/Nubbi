import { isHistoryTransaction } from "@tiptap/pm/history";
import Image from "@tiptap/extension-image";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { ReactNodeViewRenderer, type Command } from "@tiptap/react";
import type { DOMOutputSpec } from "@tiptap/pm/model";
import {
  GalleryMarkdown,
  imageMarkdown,
  markdownImageAttrs,
  packImages,
  readImages,
} from "./gallery";
import ImageNodeView from "./components/ImageNodeView";
import type { EditorImageOptions, ImageNodeAttrs } from "./types";
import {
  cleanupImageUploads,
  resumeHistoryUploads,
  getImageFileValidationError,
  getImageFiles,
  isValidImageUrl,
  uploadImageBatch,
} from "./upload";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    EditorImage: {
      insertImagePlaceholder: () => ReturnType;
      setImageFromUrl: (src: string, attrs?: Partial<ImageNodeAttrs>) => ReturnType;
      uploadImages: (files: File[]) => ReturnType;
      uploadImage: (file: File) => ReturnType;
    };
  }
}

/** 扩展编辑器图片节点，协调本地占位、上传和画廊展示。 */
const EditorImage = Image.extend<EditorImageOptions>({
  name: "image",

  /** 保留基础图片配置，并设置编辑器默认上传大小限制。 */
  addOptions() {
    return {
      ...Image.options,
      maxFileSize: 5 * 1024 * 1024,
      getServices: () => ({}),
    };
  },

  /** 为单图节点补充组合图片的 Markdown 解析能力。 */
  addExtensions() {
    return [GalleryMarkdown];
  },

  /** 优先识别画廊的图片与说明，其余内容沿用基础图片规则。 */
  parseHTML() {
    return [
      {
        tag: "figure[data-nubbi-gallery]",
        getAttrs: (element) => {
          const images = Array.from(element.querySelectorAll("img[src]"), (img) => ({
            src: img.getAttribute("src"),
            alt: img.getAttribute("alt"),
            title: img.getAttribute("title"),
          }));
          const caption =
            element.getAttribute("data-gallery-caption") ??
            element.querySelector("figcaption")?.textContent;
          return images.length ? packImages(images, caption) : false;
        },
      },
      ...(this.parent?.() ?? []),
    ];
  },

  /** 将可保存的图片属性与上传过程中的临时属性分开配置。 */
  addAttributes() {
    return {
      ...this.parent?.(),
      additionalImages: { default: [], rendered: false },
      galleryCaption: { default: null, rendered: false },
      status: {
        default: "done",
        parseHTML: () => "done",
        renderHTML: () => ({}),
      },
      uploadId: {
        default: null,
        parseHTML: () => null,
        renderHTML: () => ({}),
      },
      errorMessage: {
        default: null,
        parseHTML: () => null,
        renderHTML: () => ({}),
      },
      src: {
        default: null,
        parseHTML: (element) => element.getAttribute("src"),
        renderHTML: (attrs) => {
          if (!attrs.src) return {};
          return { src: attrs.src };
        },
      },
    };
  },

  /**
   * 根据有效图片数量输出单图或画廊结构。
   * @param context 当前节点和已解析的 HTML 属性。
   * @returns 编辑器可序列化的 HTML 结构。
   */
  renderHTML({ node, HTMLAttributes }) {
    const images = readImages(node.attrs).filter((image) => image.src);
    if (!images.length) return ["span", { "data-type": "image-placeholder" }, ""];
    if (images.length === 1)
      return [
        "div",
        [
          "img",
          { ...HTMLAttributes, src: images[0].src, alt: images[0].alt, title: images[0].title },
        ],
      ];
    const children: DOMOutputSpec[] = images.map(({ src, alt, title }) => [
      "img",
      { src, alt, title },
    ]);
    return [
      "figure",
      { "data-nubbi-gallery": "", "data-gallery-caption": node.attrs.galleryCaption },
      ...children,
    ];
  },

  renderMarkdown: (node) => imageMarkdown(node.attrs ?? {}),
  parseMarkdown: (token, helpers) => helpers.createNode("image", { ...markdownImageAttrs(token) }),

  /** 使用图片节点视图处理预览、进度和失败反馈。 */
  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView);
  },

  /** 将图片占位、链接插入和本地文件上传注册为编辑器命令。 */
  addCommands() {
    return {
      insertImagePlaceholder:
        (): Command =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: {
              status: "placeholder",
            },
          });
        },
      setImageFromUrl:
        (src, attrs = {}): Command =>
        ({ commands }) => {
          const nextSrc = src.trim();
          if (!isValidImageUrl(nextSrc)) return false;

          return commands.insertContent({
            type: this.name,
            attrs: {
              ...attrs,
              errorMessage: null,
              src: nextSrc,
              status: "done",
              uploadId: null,
            },
          });
        },
      uploadImage:
        (file) =>
        ({ commands }) =>
          commands.uploadImages([file]),
      uploadImages:
        (files) =>
        ({ commands, dispatch }) => {
          const { maxFileSize, getServices } = this.options;
          const { onUploadImage: uploadHandler, imageUploadTypes } = getServices();
          if (
            !this.editor.isEditable ||
            !uploadHandler ||
            !files.length ||
            files.some((file) => getImageFileValidationError(file, maxFileSize, imageUploadTypes))
          )
            return false;
          if (!dispatch) return true;
          return uploadImageBatch({
            editor: this.editor,
            files,
            uploadHandler,
            apply: (images) =>
              commands.insertContent({ type: this.name, attrs: packImages(images) }),
          });
        },
    };
  },

  /**
   * 统一接收粘贴和拖入的图片，并在文档变化时协调上传任务和历史恢复。
   * @returns 图片输入及上传生命周期插件。
   */
  addProseMirrorPlugins() {
    /** 从粘贴或拖入的批次中保留可上传文件，逐项提示被跳过的原因。 */
    const keepValidFiles = (files: File[]): File[] => {
      const { onNotify, onUploadImage, imageUploadTypes } = this.options.getServices();
      if (!onUploadImage) {
        onNotify?.({ tone: "info", message: "请使用图片链接插入图片" });
        return [];
      }
      return files.filter((file) => {
        const error = getImageFileValidationError(file, this.options.maxFileSize, imageUploadTypes);
        if (error) onNotify?.({ tone: "warning", message: error });
        return !error;
      });
    };

    return [
      new Plugin({
        key: new PluginKey("imageUploadHandler"),
        props: {
          handlePaste: (_view, event) => {
            if (!this.editor.isEditable) return false;
            const items = Array.from(event.clipboardData?.items || []);
            const imageFiles = items
              .filter((item) => item.type.startsWith("image/"))
              .map((item) => item.getAsFile())
              .filter((file): file is File => Boolean(file));

            if (imageFiles.length === 0) return false;

            const validFiles = keepValidFiles(imageFiles);
            if (validFiles.length) this.editor.commands.uploadImages(validFiles);
            return true;
          },
          handleDrop: (view, event) => {
            if (!this.editor.isEditable) return false;
            const imageFiles = getImageFiles(event.dataTransfer?.files || []);
            if (imageFiles.length === 0) return false;

            event.preventDefault();

            const validFiles = keepValidFiles(imageFiles);

            if (validFiles.length === 0) return true;

            const dropPosition = view.posAtCoords({
              left: event.clientX,
              top: event.clientY,
            })?.pos;

            if (typeof dropPosition === "number") {
              view.dispatch(
                view.state.tr.setSelection(TextSelection.create(view.state.doc, dropPosition)),
              );
            }

            this.editor.commands.uploadImages(validFiles);

            return true;
          },
        },
        appendTransaction: (transactions, _previous, next) => {
          if (transactions.some((transaction) => transaction.docChanged)) {
            cleanupImageUploads(this.editor, next.doc);
            if (transactions.some(isHistoryTransaction)) resumeHistoryUploads(next.doc);
          }

          return null;
        },
      }),
    ];
  },

  /** 切换桌面菜单会重建插件视图，仅在所属编辑器真正销毁时取消全部上传。 */
  onDestroy() {
    cleanupImageUploads(this.editor);
  },
});

export default EditorImage;
