import Image from "@tiptap/extension-image";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { ReactNodeViewRenderer } from "@tiptap/react";
import type { DOMOutputSpec } from "@tiptap/pm/model";
import { GalleryMarkdown, imageMarkdown, markdownImageAttrs, packImages, readImages } from "./gallery";
import type { Command } from "@tiptap/react";
import { toast } from "@/components/ui/toast";
import ImageComponent from "./ImageComponent";
import type { DImageOptions, ImageNodeAttrs } from "./types";
import {
  cleanupDetachedUploadTasks,
  cleanupEditorUploadTasks,
  getImageFileValidationError,
  getImageFiles,
  isValidImageUrl,
  uploadImageBatch,
} from "./upload";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    DImage: {
      insertImagePlaceholder: () => ReturnType;
      setImageFromUrl: (
        src: string,
        attrs?: Partial<ImageNodeAttrs>,
      ) => ReturnType;
      uploadImages: (files: File[]) => ReturnType;
      uploadImage: (file: File) => ReturnType;
    };
  }
}

const DImage = Image.extend<DImageOptions>({
  name: "image",

  addOptions() {
    return {
      ...Image.options,
      maxFileSize: 5 * 1024 * 1024,
      uploadHandler: async () => "",
    };
  },

  addExtensions() { return [GalleryMarkdown]; },

  parseHTML() {
    return [{
      tag: "figure[data-nubbi-gallery]",
      getAttrs: element => {
        const images = Array.from(element.querySelectorAll("img[src]"), img => ({
          src: img.getAttribute("src"), alt: img.getAttribute("alt"), title: img.getAttribute("title"),
        }));
        return images.length ? packImages(images, element.querySelector("figcaption")?.textContent) : false;
      },
    }, ...(this.parent?.() ?? [])];
  },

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

  renderHTML({ node, HTMLAttributes }) {
    const images = readImages(node.attrs).filter(image => image.src);
    if (!images.length) return ["span", { "data-type": "image-placeholder" }, ""];
    if (images.length === 1) return ["div", ["img", { ...HTMLAttributes, src: images[0].src, alt: images[0].alt, title: images[0].title }]];
    const children: DOMOutputSpec[] = images.map(({ src, alt, title }) => ["img", { src, alt, title }]);
    if (node.attrs.galleryCaption) children.push(["figcaption", node.attrs.galleryCaption]);
    return ["figure", { "data-nubbi-gallery": "" }, ...children];
  },

  renderMarkdown: node => imageMarkdown(node.attrs ?? {}),
  parseMarkdown: (token, helpers) => helpers.createNode("image", { ...markdownImageAttrs(token) }),

  addNodeView() {
    return ReactNodeViewRenderer(ImageComponent);
  },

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
      uploadImage: file => ({ commands }) => commands.uploadImages([file]),
      uploadImages: files => ({ commands, dispatch }) => {
        if (!dispatch) return files.length > 0 && files.every(file => !getImageFileValidationError(file, this.options.maxFileSize));
        return uploadImageBatch({
          editor: this.editor, files, maxFileSize: this.options.maxFileSize, uploadHandler: this.options.uploadHandler,
          apply: images => commands.insertContent({ type: this.name, attrs: packImages(images) }),
        });
      },
    };
  },

  addProseMirrorPlugins() {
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

            const validFiles = imageFiles.filter((file) => {
              const error = getImageFileValidationError(
                file,
                this.options.maxFileSize,
              );

              if (error) {
                toast.warning(error);
                return false;
              }
              return true;
            });
            if (validFiles.length) this.editor.commands.uploadImages(validFiles);
            return true;
          },
          handleDrop: (view, event) => {
            if (!this.editor.isEditable) return false;
            const imageFiles = getImageFiles(event.dataTransfer?.files || []);
            if (imageFiles.length === 0) return false;

            event.preventDefault();

            const validFiles = imageFiles.filter((file) => {
              const error = getImageFileValidationError(
                file,
                this.options.maxFileSize,
              );

              if (error) {
                toast.warning(error);
                return false;
              }

              return true;
            });

            if (validFiles.length === 0) return true;

            const dropPosition = view.posAtCoords({
              left: event.clientX,
              top: event.clientY,
            })?.pos;

            if (typeof dropPosition === "number") {
              view.dispatch(
                view.state.tr.setSelection(
                  TextSelection.create(view.state.doc, dropPosition),
                ),
              );
            }

            this.editor.commands.uploadImages(validFiles);

            return true;
          },
        },
        appendTransaction: (transactions, _previous, next) => {
          if (transactions.some((transaction) => transaction.docChanged)) {
            cleanupDetachedUploadTasks(this.editor, next.doc);
          }

          return null;
        },
        view: () => ({
          destroy: () => {
            cleanupEditorUploadTasks(this.editor);
          },
        }),
      }),
    ];
  },
});

export default DImage;
