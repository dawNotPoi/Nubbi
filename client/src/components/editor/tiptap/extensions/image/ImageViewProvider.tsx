import { useLayoutEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Scan, X, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPopup, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useIsMobile } from "@/hooks/useIsMobile";
import { imageViewContext, type PreviewImage } from "./imageViewContext";
import { ImageStrip } from "./components/ImageStrip";
import { usePhotoSwipe } from "./usePhotoSwipe";

interface Album {
  images: PreviewImage[];
  index: number;
  onNavigate: (index: number) => void;
}

const CONTROL = "size-11 rounded-full bg-[var(--photo-viewer-control)] text-[var(--photo-viewer-ink)] hover:brightness-125 focus-visible:ring-2 focus-visible:ring-current disabled:opacity-30";

/**
 * 独立的全屏看图层，编辑器与手机共用同一套缩放和翻页状态。
 * @param props 编辑器内容。
 * @returns 附带模态图片查看器的编辑器。
 */
export function ImageViewProvider({ children }: { children: ReactNode }): ReactElement {
  const mobile = useIsMobile();
  const [album, setAlbum] = useState<Album | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const context = useMemo(() => ({ mobile, preview: (images: PreviewImage[], index: number, onNavigate: (index: number) => void, trigger: HTMLElement) => {
    opener.current = trigger;
    setAlbum({ images, index, onNavigate });
  } }), [mobile]);
  return <imageViewContext.Provider value={context}>
    {children}
    <Dialog open={!!album} onOpenChange={open => { if (!open) setAlbum(null); }}>
      <DialogPortal>
        <DialogPopup initialFocus={closeButton} finalFocus={opener}
          className="fixed inset-0 z-[1250] flex h-dvh w-full flex-col bg-[var(--photo-viewer-surface)] text-[var(--photo-viewer-ink)] outline-none"
          onClick={event => event.stopPropagation()}>
          <DialogTitle className="sr-only">图片预览</DialogTitle>
          {album && <PhotoViewer album={album} closeRef={closeButton} close={() => setAlbum(null)} />}
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  </imageViewContext.Provider>;
}

/** 保持工具栏与缩略图的键盘焦点，切换时只重置主图的缩放和载入状态。 */
function PhotoViewer({ album, closeRef, close }: {
  album: Album; closeRef: React.RefObject<HTMLButtonElement | null>; close: () => void;
}): ReactElement {
  const { images } = album;
  const [index, setIndex] = useState(album.index);
  const [zoomWidth, setZoomWidth] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const focal = useRef({ x: 0.5, y: 0.5, screenX: 0, screenY: 0 });
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const photo = images[index];

  /** 新图总是从适应窗口开始，并将当前页同步到正文图片集。 */
  function navigate(next: number): void {
    if (next === index || !images[next]) return;
    setIndex(next);
    setZoomWidth(0);
    setLoaded(false);
    setFailed(false);
    drag.current = null;
    album.onNavigate(next);
  }
  const swipe = usePhotoSwipe(direction => navigate(index + direction));

  /** 放大后保持所点的位置可见，工具栏触发时使用图像中心。 */
  function toggleZoom(x?: number, y?: number): void {
    if (zoomWidth) { setZoomWidth(0); return; }
    const element = img.current;
    if (!element?.naturalWidth) return;
    const r = element.getBoundingClientRect();
    const screenX = x ?? r.left + r.width / 2;
    const screenY = y ?? r.top + r.height / 2;
    focal.current = { x: (screenX - r.left) / r.width, y: (screenY - r.top) / r.height, screenX, screenY };
    setZoomWidth(element.naturalWidth > r.width + 1 ? element.naturalWidth : Math.round(r.width * 2));
  }

  useLayoutEffect(() => {
    const area = stage.current;
    if (!area) return;
    area.scrollTo(0, 0);
    if (!zoomWidth || !img.current) return;
    const r = img.current.getBoundingClientRect();
    const f = focal.current;
    area.scrollBy(r.left + r.width * f.x - f.screenX, r.top + r.height * f.y - f.screenY);
  }, [zoomWidth, index]);

  return <div className="flex min-h-0 flex-1 flex-col px-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    onKeyDown={event => {
      if (event.altKey || event.metaKey || event.ctrlKey || zoomWidth) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        navigate(index + (event.key === "ArrowRight" ? 1 : -1));
      }
    }}>
    <header className="flex min-h-14 shrink-0 items-center justify-between gap-3 px-3 md:px-6">
      <span aria-live="polite" className="pl-2 text-sm tabular-nums text-[var(--photo-viewer-muted)]">{index + 1} / {images.length}</span>
      <div className="flex gap-2">
        <Button size="icon" className={CONTROL} disabled={!loaded} aria-label={zoomWidth ? "适应窗口" : "放大查看"} onClick={() => toggleZoom()}>{zoomWidth ? <Scan /> : <ZoomIn />}</Button>
        <Button ref={closeRef} size="icon" className={CONTROL} aria-label="关闭预览" onClick={close}><X /></Button>
      </div>
    </header>
    <div className="relative min-h-0 flex-1">
      <div ref={stage} role="region" tabIndex={0} aria-label="预览图像"
        className={`absolute inset-0 overflow-auto overscroll-contain focus-visible:outline-focus-ring ${zoomWidth ? "touch-auto cursor-grab active:cursor-grabbing" : "touch-pan-y"}`}
        {...(!zoomWidth && swipe)}
        onPointerDown={event => {
          if (!zoomWidth || event.pointerType !== "mouse" || event.button !== 0) return;
          const area = event.currentTarget;
          drag.current = { x: event.clientX, y: event.clientY, left: area.scrollLeft, top: area.scrollTop };
          area.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const d = drag.current;
          if (d) event.currentTarget.scrollTo(d.left + d.x - event.clientX, d.top + d.y - event.clientY);
        }}
        onLostPointerCapture={() => { drag.current = null; }}>
        <div className={zoomWidth ? "grid min-h-full w-max min-w-full place-items-center" : "grid h-full w-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center px-2 md:px-16"}>
          {failed ? <div role="status" className="grid justify-items-center gap-3"><span>图片加载失败</span>
            <Button variant="secondary" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>重试</Button></div> :
            <img key={index + "-" + attempt} ref={img} draggable={false} alt={photo.alt} src={photo.src}
              onLoad={() => setLoaded(true)} onError={() => { setLoaded(false); setFailed(true); }}
              onClick={event => { if (!zoomWidth && loaded) toggleZoom(event.clientX, event.clientY); }}
              style={zoomWidth ? { width: zoomWidth } : undefined}
              className={zoomWidth ? "block h-auto max-w-none" : "block h-auto max-h-full w-auto max-w-full cursor-zoom-in object-contain"} />}
        </div>
      </div>
      {!loaded && !failed && <Spinner aria-label="加载图片" className="pointer-events-none absolute top-1/2 left-1/2 size-5" />}
      {images.length > 1 && <>
        <Button size="icon" className={`${CONTROL} absolute left-2 top-1/2 hidden -translate-y-1/2 md:inline-flex`} aria-label="上一张" disabled={!index} onClick={() => navigate(index - 1)}><ChevronLeft /></Button>
        <Button size="icon" className={`${CONTROL} absolute right-2 top-1/2 hidden -translate-y-1/2 md:inline-flex`} aria-label="下一张" disabled={index === images.length - 1} onClick={() => navigate(index + 1)}><ChevronRight /></Button>
      </>}
    </div>
    <footer className="grid shrink-0 justify-items-center gap-1 px-4 py-2 md:py-3">
      {photo.title && <p className="max-h-[12dvh] max-w-prose overflow-auto break-words text-center text-sm">{photo.title}</p>}
      {images.length > 1 && <ImageStrip photos={images} index={index} onSelect={navigate} label="预览缩略图" />}
    </footer>
  </div>;
}
