import { useEffect, useRef, type ReactElement } from "react";

/** 每个缩略图始终对应一个相册位置，上传失败的项目也可选中处理。 */
interface ImageStripProps {
  photos: { src?: string | null; alt?: string | null }[];
  index: number;
  onSelect: (index: number) => void;
  label: string;
}

/**
 * 正文、管理面板与预览共用同一种缩略图导航，只在条带内部滚动。
 * @param props 图片列表、当前位置、切换回调与无障碍名称。
 * @returns 可横向滚动的缩略图条。
 */
export function ImageStrip({ photos, index, onSelect, label }: ImageStripProps): ReactElement {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = strip.current;
    const thumb = row?.children[index];
    if (!row || !(thumb instanceof HTMLElement)) return;
    /** 仅在对应方向仍有隐藏图片时淡化边缘。 */
    const edges = () => {
      row.style.setProperty("--strip-left", row.scrollLeft > 2 ? "8px" : "0px");
      row.style.setProperty(
        "--strip-right",
        row.scrollLeft + row.clientWidth < row.scrollWidth - 2 ? "8px" : "0px",
      );
    };
    /** 面板尺寸或方向改变后仍保持选中缩略图可见。 */
    const reveal = () => {
      if (
        thumb.offsetLeft < row.scrollLeft + 4 ||
        thumb.offsetLeft + thumb.offsetWidth > row.scrollLeft + row.clientWidth - 4
      ) {
        row.scrollLeft = thumb.offsetLeft - (row.clientWidth - thumb.offsetWidth) / 2;
      }
      edges();
    };
    /** 鼠标滚轮也能浏览缩略图，到达端点后继续滚动正文。 */
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY))
        return;
      const previous = row.scrollLeft;
      row.scrollLeft +=
        event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? row.clientWidth : 1);
      if (previous !== row.scrollLeft) event.preventDefault();
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(row);
    row.addEventListener("scroll", edges);
    row.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", edges);
      row.removeEventListener("wheel", wheel);
    };
  }, [index, photos.length]);
  return (
    <div
      ref={strip}
      role="group"
      aria-label={label}
      onKeyDown={(event) => {
        const next = {
          ArrowRight: index + 1,
          ArrowLeft: index - 1,
          Home: 0,
          End: photos.length - 1,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        if (!photos[next]) return;
        onSelect(next);
        const button = strip.current?.children[next];
        if (button instanceof HTMLButtonElement) button.focus({ preventScroll: true });
      }}
      className="relative flex w-fit max-w-full min-w-0 items-center gap-1 overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,currentColor_var(--strip-left,0px),currentColor_calc(100%_-_var(--strip-right,0px)),transparent)]"
    >
      {photos.map((photo, i) => (
        <button
          key={i}
          type="button"
          data-image-thumbnail
          tabIndex={i === index ? 0 : -1}
          aria-label={`第 ${i + 1} 张${photo.alt ? "，" + photo.alt : ""}`}
          aria-current={i === index ? "true" : undefined}
          onClick={() => onSelect(i)}
          className="relative grid h-11 w-14 [&>*]:pointer-events-none shrink-0 place-items-center overflow-hidden rounded-control border-2 border-transparent p-0.5 opacity-75 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-current aria-current:border-current aria-current:opacity-100 md:h-12 md:w-16"
        >
          <span
            aria-hidden="true"
            className="absolute inset-1 grid place-items-center rounded-[4px] bg-bg-hover text-xs text-text-muted"
          >
            {i + 1}
          </span>
          {photo.src && (
            <img
              key={photo.src}
              src={photo.src}
              onError={(event) => {
                event.currentTarget.hidden = true;
              }}
              loading="lazy"
              alt=""
              className="relative h-full max-h-full w-full min-h-0 rounded-[4px] bg-surface object-cover"
            />
          )}
        </button>
      ))}
    </div>
  );
}
