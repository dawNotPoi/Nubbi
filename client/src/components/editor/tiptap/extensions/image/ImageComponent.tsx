import { Button, buttonVariants } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import Popover from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Ellipsis, ImagePlus, SlidersHorizontal } from "lucide-react";
import { useContext, useState, type ReactElement } from "react";
import ImagePopoverContent from "./components/ImagePopoverContent";
import { ImageStrip } from "./components/ImageStrip";
import { usePhotoSwipe } from "./usePhotoSwipe";
import { imageViewContext } from "./imageViewContext";
import { packImages, readImages } from "./gallery";
import type { DImageOptions, ImageNodeAttrs } from "./types";
import {
  cancelImageUpload, getImageFileValidationError, getImageUploadPreviewUrl,
  rememberUploadSize, uploadImageBatch,
} from "./upload";

/**
 * 以整行承载图片选区与工具，图片按自身比例适配可用宽高。
 * @param props 图片节点、编辑器及节点操作。
 * @returns 正文图片或可重试的上传占位块。
 */
export default function ImageNodeView({
  node, editor, getPos, selected, updateAttributes, deleteNode, extension,
}: NodeViewProps): ReactElement {
  const images = readImages(node.attrs);
  const gallery = images.length > 1;
  const src = images[0].src;
  const title = gallery ? node.attrs.galleryCaption as string | null : images[0].title;
  const view = useContext(imageViewContext);
  const [panel, setPanel] = useState<"actions" | "add" | "replace" | "manage" | "details" | null>(null);
  const [position, setItemIndex] = useState(0);
  const itemIndex = Math.min(position, images.length - 1);
  const item = images[itemIndex];
  const { alt, errorMessage, status, uploadId, width, height } = item;
  const photos = images.map(image => ({ ...image, src: getImageUploadPreviewUrl(image.uploadId) || image.src }));
  const swipe = usePhotoSwipe(step => setItemIndex(Math.max(0, Math.min(itemIndex + step, images.length - 1))));
  const [editingCaption, setEditingCaption] = useState(false);
  const { maxFileSize, uploadHandler } = extension.options as DImageOptions;
  const localPreview = status === "uploading" ? getImageUploadPreviewUrl(uploadId) : "";
  const uploading = Boolean(localPreview);
  const imageSrc = localPreview || item.src;
  const error = status === "error" ? errorMessage || "图片上传失败" : status === "uploading" && !uploading ? "上传已中断" : null;

  /** 将本批图片追加到当前块，或者只替换指定项目，上传期间保留旧地址。 */
  function applySources(entries: ImageNodeAttrs[]): boolean {
    const next = images.slice();
    if (panel === "replace" && item) {
      const first = entries[0];
      cancelImageUpload(item.uploadId, editor);
      next[itemIndex] = first.uploadId && item.src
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

  /** 一次创建有序占位，上传完成后按各自任务编号更新。 */
  function uploadFiles(files: File[]): void {
    if (!uploadHandler) { toast.error("未配置图片上传方法"); return; }
    const error = files.map(file => getImageFileValidationError(file, maxFileSize)).find(Boolean);
    if (error) { toast.warning(error); return; }
    uploadImageBatch({ editor, files, maxFileSize, uploadHandler, apply: applySources });
  }

  /** 移动整条图片数据，保留其尺寸、说明以及进行中的上传任务。 */
  function moveImage(from: number, to: number): void {
    const next = images.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    setItemIndex(to);
    updateAttributes(packImages(next, node.attrs.galleryCaption));
  }

  /** 剩一张图时返回单图，原有的单图图注随之恢复。 */
  function removeItem(): void {
    if (!item || !gallery) return;
    cancelImageUpload(item.uploadId, editor);
    updateAttributes(packImages(images.filter((_, index) => index !== itemIndex), node.attrs.galleryCaption));
    setItemIndex(Math.min(itemIndex, images.length - 2));
    setPanel(images.length > 2 ? "manage" : null);
  }

  /** 仅复制已经保存的地址。 */
  async function copyImageUrl(): Promise<void> {
    if (!item?.src) return;
    try { await navigator.clipboard.writeText(item.src); toast.success("图片链接已复制"); }
    catch { toast.error("复制失败"); }
  }

  /** 图注获得焦点时也选中整块，同时保留输入光标。 */
  function selectImage(): void {
    const pos = getPos();
    if (!selected && typeof pos === "number") editor.commands.setNodeSelection(pos);
  }

  /** 点击图片或结束编辑时，将键盘焦点交还正文。 */
  function activateImage(): void {
    selectImage();
    editor.view.focus();
  }

  /** 面板打开时保持整块的选中反馈。 */
  function openEditor(next: boolean): void {
    if (next) activateImage();
    setPanel(next ? (gallery ? "manage" : src ? "actions" : "add") : null);
  }

  /** 将原图交给编辑器共享的预览层。 */
  function previewImage(trigger: HTMLElement): void {
    const available = images.flatMap((image, position) => image.src ? [{
      src: image.src, alt: image.alt ?? "", title: image.title, position,
    }] : []);
    const index = available.findIndex(image => image.position === itemIndex);
    if (index >= 0) view?.preview(available, index, next => setItemIndex(available[next].position), trigger);
  }

  const trigger = gallery || imageSrc
    ? <button type="button" aria-label={gallery ? "管理图片集" : "更多图片操作"} title={gallery ? "管理图片集" : "更多图片操作"} className={buttonVariants({ size: "icon", variant: "ghost" })}>{gallery ? <SlidersHorizontal /> : <Ellipsis />}</button>
    : <button type="button" aria-label={error ? "重新选择图片" : "添加图片"}
        className="flex min-h-16 w-full items-center justify-center gap-2 rounded-control border border-dashed border-border-button bg-canvas text-sm text-text-muted row-feedback focus-visible:ring-2 focus-visible:ring-focus-ring">
        <ImagePlus size={20} /><span>{error ? error + " · 重新选择" : "添加图片"}</span>
      </button>;
  const panelTitle = panel === "manage" ? "管理图片" : panel === "details" ? (gallery ? "图片说明" : "替代文本")
    : panel === "actions" ? "图片操作" : panel === "replace" ? "替换图片" : "添加图片";
  const menuItem = "w-full justify-start";
  let content: ReactElement | null = null;
  if (panel === "actions") {
    content = <div role="group" aria-label="图片操作" className="grid gap-0.5">
      {!gallery && <>
        <Button variant="ghost" className={menuItem} onClick={() => setPanel("replace")}>替换图片</Button>
        <Button variant="ghost" className={menuItem} onClick={() => setPanel("details")}>编辑替代文本</Button>
      </>}
      <Button variant="ghost" className={menuItem} onClick={() => { void copyImageUrl(); setPanel(null); }}>复制当前图片链接</Button>
      <Button variant="ghost" className="w-full justify-start text-danger-text" onClick={deleteNode}>{gallery ? "删除图片集" : "删除图片"}</Button>
    </div>;
  } else if (panel === "add" || panel === "replace") {
    content = <ImagePopoverContent maxFileSize={maxFileSize} multiple={panel === "add"}
      onFiles={uploadFiles} onLinks={urls => applySources(urls.map(url => ({ src: url })))} />;
  } else if (panel === "manage") {
    /** 编辑与正文共享当前项，逐次写入可避免切换缩略图时丢失输入。 */
    const edit = (changes: Partial<ImageNodeAttrs>): void => {
      const next = images.slice();
      next[itemIndex] = { ...item, ...changes };
      updateAttributes(packImages(next, node.attrs.galleryCaption));
    };
    content = <div className="grid min-w-0 gap-3 p-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{view?.mobile ? "当前图片" : "管理图片集"}</span>
        <span className="ml-auto text-xs tabular-nums text-text-muted">{itemIndex + 1} / {images.length}</span>
        <Button variant="ghost" size="icon" aria-label="更多图片集操作" title="更多图片集操作" onClick={() => setPanel("actions")}><Ellipsis /></Button>
      </div>
      <ImageStrip photos={photos} index={itemIndex} onSelect={setItemIndex} label="管理缩略图" />
      <label className="grid gap-1 text-xs text-text-muted">图注<Input value={item.title ?? ""} onChange={event => edit({ title: event.target.value || null })} /></label>
      <label className="grid gap-1 text-xs text-text-muted">替代文本<Input value={item.alt ?? ""} onChange={event => edit({ alt: event.target.value || null })} /></label>
      <div className="flex items-center gap-1 border-t border-border-row pt-2">
        <Button variant="ghost" size="icon" aria-label="前移当前图片" title="前移" disabled={!itemIndex} onClick={() => moveImage(itemIndex, itemIndex - 1)}><ArrowLeft /></Button>
        <Button variant="ghost" size="icon" aria-label="后移当前图片" title="后移" disabled={itemIndex === images.length - 1} onClick={() => moveImage(itemIndex, itemIndex + 1)}><ArrowRight /></Button>
        <Button variant="outline" className="ml-auto" onClick={() => setPanel("replace")}>替换图片</Button>
        <Button variant="ghost" className="text-danger-text" onClick={removeItem}>移除</Button>
      </div>
    </div>;
  } else if (panel === "details" && item) {
    content = <form className="grid gap-3 p-1" onSubmit={event => {
      event.preventDefault();
      updateAttributes({ alt: String(new FormData(event.currentTarget).get("alt") ?? "").trim() || null });
      setPanel(null);
    }}>
      <label className="grid gap-1 text-sm">替代文本<Input name="alt" defaultValue={item.alt ?? ""} placeholder="描述画面内容" /></label>
      <Button type="submit" className="justify-self-end" variant="primary">保存</Button>
    </form>;
  }
  const showTools = editor.isEditable && (gallery || !uploading);
  const captionLayout = "w-full px-2 py-1 text-center text-sm leading-5 whitespace-pre-wrap [overflow-wrap:anywhere] max-md:py-3";
  const management = editor.isEditable && ((!gallery && !imageSrc) || showTools) && (view?.mobile
    ? <Modal open={panel !== null} onOpenChange={openEditor} trigger={trigger} title={panelTitle}>{content}</Modal>
    : <Popover open={panel !== null} onOpen={() => openEditor(true)} onClose={() => setPanel(null)}
        trigger={trigger} className={panel === "actions" ? "w-44" : "w-[min(20rem,calc(100vw-24px))]"}>
        {content}
      </Popover>);

  return <NodeViewWrapper className="image-node-view group/image relative w-full min-w-0" contentEditable={false}>
    {!gallery && !imageSrc ? management : <figure className="m-0">
      <div {...(gallery ? swipe : {})}
        className={gallery
          ? "relative grid aspect-[3/2] max-h-[min(56dvh,30rem)] w-full touch-pan-y grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden rounded-control bg-surface-subtle [container-type:size]"
          : "relative grid min-h-12 grid-cols-[minmax(0,1fr)] place-items-center"}
        onClick={event => { if (editor.isEditable && event.target === event.currentTarget) activateImage(); }}>
        {imageSrc && <button type="button" disabled={uploading} aria-label="预览当前图片"
          className="grid w-fit min-w-0 max-w-full cursor-zoom-in place-items-center rounded-compact focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current"
          onClick={event => previewImage(event.currentTarget)}>
          <img src={imageSrc} alt={alt ?? ""} draggable={false} decoding="async" loading={uploading ? "eager" : "lazy"}
            width={uploading ? undefined : width ?? undefined} height={uploading ? undefined : height ?? undefined}
            className={gallery ? "block h-auto max-h-[100cqh] w-auto max-w-full object-contain" : "block h-auto max-h-[70dvh] w-auto max-w-full rounded-compact object-contain"}
            onLoad={uploading && uploadId ? event => rememberUploadSize(uploadId, event.currentTarget) : undefined} />
        </button>}
        {uploading && <span role="status" className="absolute bottom-2 right-2 rounded-control bg-surface p-1.5"><Spinner className="size-4" /><span className="sr-only">上传中</span></span>}
        {error && <span role="status" className="absolute bottom-2 max-w-full rounded-control bg-surface px-2 text-sm text-danger-text">{error}</span>}
      </div>
      {gallery && <div className="mt-1.5 flex min-w-0 items-center justify-between gap-2">
        <ImageStrip photos={photos} index={itemIndex} onSelect={setItemIndex} label="图片集缩略图" />
        <div className="flex shrink-0 items-center text-text-muted">
          <Button variant="ghost" size="icon" disabled={!itemIndex} aria-label="前一张图片" onClick={() => setItemIndex(itemIndex - 1)}><ChevronLeft /></Button>
          <span aria-live="polite" className="whitespace-nowrap text-xs tabular-nums">{itemIndex + 1} / {images.length}</span>
          <Button variant="ghost" size="icon" disabled={itemIndex === images.length - 1} aria-label="后一张图片" onClick={() => setItemIndex(itemIndex + 1)}><ChevronRight /></Button>
        </div>
      </div>}
      {(title || (editor.isEditable && (selected || editingCaption))) && <figcaption className="mt-1 text-center text-sm text-text-muted">
        {!editor.isEditable || (!gallery && uploading) ? <span className="break-words">{title}</span>
          : !editingCaption ? <button type="button" aria-label="编辑图注"
              className={`rounded-compact hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-current ${captionLayout}`}
              onClick={() => { selectImage(); setEditingCaption(true); }}>{title || "添加图注…"}</button>
          : <div className="relative">
            {/* 由同排版的文本撑开整行，输入框聚焦前后以及容器变宽变窄时都随其换行。 */}
            <span aria-hidden="true" className={`invisible block ${captionLayout}`}>{title || "添加图注…"}</span>
            <Textarea autoFocus rows={1} aria-label="图注" value={title ?? ""} placeholder="添加图注…"
              className={`absolute inset-0 h-full min-h-0 resize-none overflow-hidden rounded-compact border-0 bg-transparent outline-1 outline-text-muted ${captionLayout}`}
              onChange={event => updateAttributes({ [gallery ? "galleryCaption" : "title"]: event.target.value.replace(/[\r\n]+/g, " ") || null })}
              onBlur={() => setEditingCaption(false)}
              onKeyDown={event => {
                event.stopPropagation();
                if (!event.nativeEvent.isComposing && (event.key === "Enter" || event.key === "Escape")) {
                  event.preventDefault();
                  activateImage();
                }
              }} />
          </div>}
      </figcaption>}
      {showTools && <div role="group" aria-label="图片工具"
        className={`absolute right-1 top-1 z-4 flex items-center rounded-control border border-border-row bg-surface p-0.5 shadow-sm ${selected || panel ? "" : "md:pointer-events-none md:opacity-0 md:group-hover/image:pointer-events-auto md:group-hover/image:opacity-100 md:group-focus-within/image:pointer-events-auto md:group-focus-within/image:opacity-100"}`}>
        <Button size="icon" variant="ghost" aria-label="追加图片" title="添加图片" onClick={() => { activateImage(); setPanel("add"); }}><ImagePlus /></Button>
        {management}
      </div>}
    </figure>}
  </NodeViewWrapper>;
}
