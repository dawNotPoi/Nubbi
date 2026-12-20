import { Button } from "@base-ui/react/button";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { ChevronLeft, ChevronRight, ImagePlus, LoaderCircle } from "lucide-react";
import { useEditorMode } from "../../../../editorModeContext";
import type { ReactElement } from "react";
import { rememberUploadSize } from "../../upload";
import { ImageStrip } from "../ImageStrip";
import { ImageManagement } from "./ImageManagement";
import { useImageBlock } from "./useImageBlock";
import { usePhotoSwipe } from "./usePhotoSwipe";

/**
 * 以整行承载图片选区与工具，图片按自身比例适配可用宽高。
 * @param props 图片节点、编辑器及节点操作。
 * @returns 正文图片或可重试的上传占位块。
 */
export default function ImageNodeView(props: NodeViewProps): ReactElement {
  const { selected } = props;
  const { mode, editable } = useEditorMode();
  const { selection, controls, activateImage, previewImage } = useImageBlock(props);
  const { gallery, item, photos, uploading, itemIndex, setItemIndex, imageSrc, error } = selection;
  const { alt, uploadId, width, height } = item;
  const { panel, setPanel } = controls;
  const swipe = usePhotoSwipe((step) =>
    setItemIndex(Math.max(0, Math.min(itemIndex + step, photos.length - 1))),
  );
  const showTools = editable && (gallery || !uploading);
  const management = editable ? (
    <ImageManagement selection={selection} controls={controls} />
  ) : null;

  return (
    <NodeViewWrapper
      className="image-node-view group/image relative w-full min-w-0"
      contentEditable={false}
    >
      {!gallery && !imageSrc ? (
        management
      ) : (
        <figure className="m-0">
          <div
            {...(gallery ? swipe : {})}
            className={
              gallery
                ? "relative grid aspect-[3/2] max-h-[min(56dvh,30rem)] w-full touch-pan-y grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center rounded-control bg-surface-subtle [container-type:size]"
                : "relative grid min-h-12 grid-cols-[minmax(0,1fr)] place-items-center"
            }
            onClick={(event) => {
              if (editable && event.target === event.currentTarget) activateImage();
            }}
          >
            {imageSrc && (
              <button
                type="button"
                disabled={uploading}
                aria-label="预览当前图片"
                data-editor-image-preview
                className="grid w-fit min-w-0 max-w-full cursor-zoom-in place-items-center rounded-[4px] shadow-(--editor-shadow) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current"
                onClick={(event) => previewImage(event.currentTarget)}
              >
                <img
                  src={imageSrc}
                  alt={alt ?? ""}
                  draggable={false}
                  decoding="async"
                  loading={uploading ? "eager" : "lazy"}
                  width={uploading ? undefined : (width ?? undefined)}
                  height={uploading ? undefined : (height ?? undefined)}
                  className={`pointer-events-none block h-auto w-auto max-w-full rounded-[inherit] object-contain ${gallery ? "max-h-[100cqh]" : "max-h-[70dvh]"}`}
                  onLoad={
                    uploading && uploadId
                      ? (event) => rememberUploadSize(uploadId, event.currentTarget)
                      : undefined
                  }
                />
              </button>
            )}
            {uploading && (
              <span
                role="status"
                className="absolute bottom-2 right-2 rounded-control bg-surface p-1.5"
              >
                <LoaderCircle
                  aria-hidden
                  className="size-4 animate-spin motion-reduce:animate-none"
                />
                <span className="sr-only">上传中</span>
              </span>
            )}
            {error && (
              <span
                role="status"
                className="absolute bottom-2 max-w-full rounded-control bg-surface px-2 text-sm text-danger-text"
              >
                {error}
              </span>
            )}
          </div>
          {gallery && (
            <div className="mt-1.5 flex min-w-0 items-center justify-between gap-2">
              <ImageStrip
                photos={photos}
                index={itemIndex}
                onSelect={setItemIndex}
                label="图片集缩略图"
              />
              <div className="flex shrink-0 items-center text-text-muted">
                <Button
                  className="dn-editor__image-icon"
                  disabled={!itemIndex}
                  aria-label="前一张图片"
                  onClick={() => setItemIndex(itemIndex - 1)}
                >
                  <ChevronLeft />
                </Button>
                <span aria-live="polite" className="whitespace-nowrap text-xs tabular-nums">
                  {itemIndex + 1} / {photos.length}
                </span>
                <Button
                  className="dn-editor__image-icon"
                  disabled={itemIndex === photos.length - 1}
                  aria-label="后一张图片"
                  onClick={() => setItemIndex(itemIndex + 1)}
                >
                  <ChevronRight />
                </Button>
              </div>
            </div>
          )}
          {showTools && (
            <div
              role="group"
              aria-label="图片工具"
              className={`dn-editor__image-tools absolute right-1 top-1 z-4 flex items-center rounded-control border border-border-row bg-surface p-0.5 shadow-sm ${mode === "touch" || selected || panel ? "" : "pointer-events-none opacity-0 group-hover/image:pointer-events-auto group-hover/image:opacity-100 group-focus-within/image:pointer-events-auto group-focus-within/image:opacity-100"}`}
            >
              <Button
                className="dn-editor__image-icon"
                aria-label="追加图片"
                title="添加图片"
                onClick={() => {
                  activateImage();
                  setPanel("add");
                }}
              >
                <ImagePlus />
              </Button>
              {management}
            </div>
          )}
        </figure>
      )}
    </NodeViewWrapper>
  );
}
