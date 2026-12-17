import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { PreviewImage } from "../../imageViewContext";
import { ImageStrip } from "../ImageStrip";

/** 当前打开的预览图片组，切换时将位置同步给正文中的原图片块。 */
export interface Album {
  images: PreviewImage[];
  index: number;
  onNavigate: (index: number) => void;
}

const CONTROL =
  "size-11 rounded-full bg-[var(--photo-viewer-control)] text-[var(--photo-viewer-ink)] hover:brightness-125 focus-visible:ring-2 focus-visible:ring-current disabled:opacity-30";
const HOLD_MS = 160;
const TAP_SLOP = 10;

/**
 * 切换图片时只重置主图状态，保留工具栏和缩略图的键盘焦点。
 * @param props 当前相册、关闭入口及其焦点引用。
 * @returns 支持缩放与翻页的预览内容。
 */
export function PhotoViewer({
  album,
  closeRef,
  close,
}: {
  album: Album;
  closeRef: React.RefObject<HTMLButtonElement | null>;
  close: () => void;
}): ReactElement {
  const { images } = album;
  const [index, setIndex] = useState(album.index);
  const [zoomWidth, setZoomWidth] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const holdTimer = useRef<number | undefined>(undefined);
  const offset = useRef({ x: 0, y: 0 });
  const [grabbing, setGrabbing] = useState(false);
  const focal = useRef({ x: 0.5, y: 0.5, screenX: 0, screenY: 0 });
  const press = useRef<{
    id: number;
    started: number;
    x: number;
    y: number;
    lastX: number;
    lastY: number;
    onImage: boolean;
    movedEarly: boolean;
    held: boolean;
  } | null>(null);
  const photo = images[index];

  /** 松手、切图或多指操作都结束当前手势，防止上一次长按影响下一张。 */
  function endPress(): void {
    window.clearTimeout(holdTimer.current);
    press.current = null;
    setGrabbing(false);
  }
  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  /** 超出窗口的方向通过滚动查看细节，其余方向可移动图片，但中心始终留在窗口内。 */
  function pan(dx: number, dy: number): void {
    const area = stage.current,
      image = img.current;
    if (!area || !image) return;
    const limitX = area.clientWidth / 2,
      limitY = area.clientHeight / 2;
    const scrollX = image.offsetWidth > area.clientWidth,
      scrollY = image.offsetHeight > area.clientHeight;
    if (!scrollX) offset.current.x = Math.max(-limitX, Math.min(limitX, offset.current.x + dx));
    if (!scrollY) offset.current.y = Math.max(-limitY, Math.min(limitY, offset.current.y + dy));
    image.style.translate = `${offset.current.x}px ${offset.current.y}px`;
    area.scrollBy(scrollX ? -dx : 0, scrollY ? -dy : 0);
  }

  /** 新图总是从适应窗口开始，并将当前页同步到正文图片集。 */
  function navigate(next: number): void {
    if (next === index || !images[next]) return;
    setIndex(next);
    setZoomWidth(0);
    setLoaded(false);
    setFailed(false);
    endPress();
    album.onNavigate(next);
  }

  /** 放大后保持所点的位置可见，工具栏触发时使用图像中心。 */
  function toggleZoom(x?: number, y?: number): void {
    if (zoomWidth) {
      setZoomWidth(0);
      return;
    }
    const element = img.current;
    if (!element?.naturalWidth) return;
    const r = element.getBoundingClientRect();
    const screenX = x ?? r.left + r.width / 2;
    const screenY = y ?? r.top + r.height / 2;
    focal.current = {
      x: (screenX - r.left) / r.width,
      y: (screenY - r.top) / r.height,
      screenX,
      screenY,
    };
    setZoomWidth(
      element.naturalWidth > r.width + 1 ? element.naturalWidth : Math.round(r.width * 2),
    );
  }

  useLayoutEffect(() => {
    const area = stage.current;
    if (!area) return;
    offset.current = { x: 0, y: 0 };
    if (img.current) img.current.style.translate = "";
    area.scrollTo(0, 0);
    if (!zoomWidth || !img.current) return;
    const r = img.current.getBoundingClientRect();
    const f = focal.current;
    area.scrollBy(r.left + r.width * f.x - f.screenX, r.top + r.height * f.y - f.screenY);
  }, [zoomWidth, index]);

  return (
    <div
      className="flex min-h-0 flex-1 flex-col px-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      onKeyDown={(event) => {
        if (event.altKey || event.metaKey || event.ctrlKey || zoomWidth) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          navigate(index + (event.key === "ArrowRight" ? 1 : -1));
        }
      }}
    >
      <header className="flex min-h-14 shrink-0 items-center justify-between gap-3 px-3 md:px-6">
        <span
          aria-live="polite"
          className="pl-2 text-sm tabular-nums text-[var(--photo-viewer-muted)]"
        >
          {index + 1} / {images.length}
        </span>
        <div className="flex gap-2">
          <Button
            size="icon"
            className={CONTROL}
            disabled={!loaded}
            aria-label={zoomWidth ? "缩小至适应窗口" : "放大查看"}
            title={zoomWidth ? "缩小至适应窗口" : "放大查看"}
            onClick={() => toggleZoom()}
          >
            {zoomWidth ? <ZoomOut /> : <ZoomIn />}
          </Button>
          <Button
            ref={closeRef}
            size="icon"
            className={CONTROL}
            aria-label="关闭预览"
            onClick={close}
          >
            <X />
          </Button>
        </div>
      </header>
      <div className="relative min-h-0 flex-1">
        <div
          ref={stage}
          role="region"
          tabIndex={0}
          aria-label="预览图像"
          className={`absolute inset-0 touch-pinch-zoom overflow-auto overscroll-contain select-none focus-visible:outline-focus-ring ${grabbing ? "cursor-grabbing" : ""}`}
          onContextMenu={(event) => {
            if (press.current) event.preventDefault();
          }}
          onPointerDown={(event) => {
            if (!event.isPrimary) {
              endPress();
              return;
            }
            if (
              event.button !== 0 ||
              (event.target instanceof Element && event.target.closest("button"))
            )
              return;
            const area = event.currentTarget;
            press.current = {
              id: event.pointerId,
              started: event.timeStamp,
              x: event.clientX,
              y: event.clientY,
              lastX: event.clientX,
              lastY: event.clientY,
              onImage: event.target === img.current,
              movedEarly: false,
              held: false,
            };
            if (loaded && press.current.onImage) {
              holdTimer.current = window.setTimeout(() => {
                if (!press.current) return;
                press.current.held = true;
                setGrabbing(true);
              }, HOLD_MS);
            }
            area.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const p = press.current;
            if (!p || p.id !== event.pointerId) return;
            const dx = event.clientX - p.x,
              dy = event.clientY - p.y;
            if (p.held) {
              pan(event.clientX - p.lastX, event.clientY - p.lastY);
            } else if (Math.hypot(dx, dy) > TAP_SLOP) {
              p.movedEarly = true;
              if (event.pointerType === "touch" && !zoomWidth && images.length > 1)
                window.clearTimeout(holdTimer.current);
            }
            p.lastX = event.clientX;
            p.lastY = event.clientY;
          }}
          onPointerUp={(event) => {
            const p = press.current;
            if (!p || p.id !== event.pointerId) return;
            endPress();
            const dx = event.clientX - p.x,
              dy = event.clientY - p.y;
            if (p.held) return;
            if (
              !zoomWidth &&
              event.pointerType === "touch" &&
              p.movedEarly &&
              Math.abs(dx) >= 45 &&
              Math.abs(dx) > Math.abs(dy) * 1.4
            ) {
              navigate(index + (dx < 0 ? 1 : -1));
            } else if (
              loaded &&
              p.onImage &&
              !p.movedEarly &&
              event.timeStamp - p.started < HOLD_MS &&
              Math.hypot(dx, dy) <= TAP_SLOP
            ) {
              toggleZoom(event.clientX, event.clientY);
            }
          }}
          onLostPointerCapture={(event) => {
            if (press.current?.id === event.pointerId) endPress();
          }}
        >
          <div
            className={
              zoomWidth
                ? "grid min-h-full w-max min-w-full place-items-center overflow-clip"
                : "grid h-full w-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center overflow-clip px-2 md:px-16"
            }
          >
            {failed ? (
              <div role="status" className="grid justify-items-center gap-3">
                <span>图片加载失败</span>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setFailed(false);
                    setAttempt(attempt + 1);
                  }}
                >
                  重试
                </Button>
              </div>
            ) : (
              <img
                key={index + "-" + attempt}
                ref={img}
                draggable={false}
                alt={photo.alt}
                src={photo.src}
                onLoad={() => setLoaded(true)}
                onError={() => {
                  setLoaded(false);
                  setFailed(true);
                }}
                style={zoomWidth ? { width: zoomWidth } : undefined}
                className={`block h-auto [-webkit-touch-callout:none] ${grabbing ? "cursor-grabbing" : zoomWidth ? "cursor-zoom-out" : "cursor-zoom-in"} ${zoomWidth ? "max-w-none" : "max-h-full w-auto max-w-full object-contain"}`}
              />
            )}
          </div>
        </div>
        {!loaded && !failed && (
          <Spinner
            aria-label="加载图片"
            className="pointer-events-none absolute top-1/2 left-1/2 size-5"
          />
        )}
        {images.length > 1 && (
          <>
            <Button
              size="icon"
              className={`${CONTROL} absolute left-2 top-1/2 hidden -translate-y-1/2 md:inline-flex`}
              aria-label="上一张"
              disabled={!index}
              onClick={() => navigate(index - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              size="icon"
              className={`${CONTROL} absolute right-2 top-1/2 hidden -translate-y-1/2 md:inline-flex`}
              aria-label="下一张"
              disabled={index === images.length - 1}
              onClick={() => navigate(index + 1)}
            >
              <ChevronRight />
            </Button>
          </>
        )}
      </div>
      {images.length > 1 && (
        <footer className="grid shrink-0 justify-items-center px-4 py-2 md:py-3">
          <ImageStrip photos={images} index={index} onSelect={navigate} label="预览缩略图" />
        </footer>
      )}
    </div>
  );
}
