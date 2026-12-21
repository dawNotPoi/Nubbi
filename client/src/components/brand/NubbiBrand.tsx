import { useCallback, useId, useState, type ReactElement } from "react";
import { cn } from "@/lib/utils";

const COMPACT_MAX_SIZE = 20;
const MARK_SIZES = { xs: COMPACT_MAX_SIZE, sm: 32, md: 40, lg: 56 } as const;

/** 「澄光极光章」的尺寸、字标显隐与样式配置。 */
export type NubbiBrandProps = {
  className?: string;
  markClassName?: string;
  /** 预设档位或图形的像素边长，默认使用 40px。 */
  size?: keyof typeof MARK_SIZES | number;
  showWordmark?: boolean;
  wordmarkClassName?: string;
};

const WORDMARK_SIZES = {
  sm: "text-[15px] tracking-[0.05em]",
  md: "text-[17px] tracking-[0.06em]",
  lg: "text-[22px] tracking-[0.08em]",
} as const;

/**
 * 渲染「澄光极光章」，小尺寸下加粗竖柱并省略内描边。
 * @param props 图形边长、字标显隐和外部样式。
 * @returns 带有单一可访问名称的矢量图形和可选的 NUBBI 字标。
 */
export function NubbiBrand({
  className,
  markClassName,
  size = "md",
  showWordmark = true,
  wordmarkClassName,
}: NubbiBrandProps): ReactElement {
  const prefix = useId();
  const bg = `${prefix}-bg`;
  const glow = `${prefix}-glow`;
  const glass = `${prefix}-glass`;
  const edge = typeof size === "number" ? size : MARK_SIZES[size];
  const wordmarkSize = edge <= MARK_SIZES.sm ? "sm" : edge <= MARK_SIZES.md ? "md" : "lg";
  const [compactOverride, setCompactOverride] = useState<boolean>();
  const compact =
    markClassName && compactOverride !== undefined ? compactOverride : edge <= COMPACT_MAX_SIZE;

  /**
   * 仅在调用方传入图形样式时监听尺寸，支持响应式样式覆盖原始边长。
   * @param mark 当前挂载的 SVG 节点。
   * @returns 卸载时的监听清理函数，无需监听时不返回。
   */
  const observeMark = useCallback((mark: SVGSVGElement | null): void | (() => void) => {
    if (!mark || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      setCompactOverride(Math.min(contentRect.width, contentRect.height) <= COMPACT_MAX_SIZE);
    });
    observer.observe(mark);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      role="img"
      aria-label="NUBBI"
      className={cn("inline-flex min-w-0 items-center gap-2.5", className)}
    >
      <svg
        ref={markClassName ? observeMark : undefined}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={edge}
        height={edge}
        fill="none"
        aria-hidden="true"
        focusable="false"
        className={cn("block shrink-0", markClassName)}
      >
        <defs>
          <linearGradient id={bg} x1="4" y1="2" x2="60" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="52%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
          <radialGradient
            id={glow}
            cx="0"
            cy="0"
            r="1"
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(16 12) rotate(42) scale(48)"
          >
            <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0" />
          </radialGradient>
          {!compact && (
            <linearGradient id={glass} x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
              <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.90" />
            </linearGradient>
          )}
        </defs>
        <rect width="64" height="64" rx="16" fill={`url(#${bg})`} />
        <rect width="64" height="64" rx="16" fill={`url(#${glow})`} />
        {compact ? (
          <>
            <rect x="15" y="15" width="10.5" height="34" rx="5.25" fill="#FFFFFF" fillOpacity="0.6" />
            <rect x="38.5" y="15" width="10.5" height="34" rx="5.25" fill="#FFFFFF" fillOpacity="0.76" />
            <path
              d="M20.25 15C17.35 15 15 17.35 15 20.25C15 21.65 15.56 23 16.56 23.98L40.02 47.44C41 48.44 42.35 49 43.75 49C46.65 49 49 46.65 49 43.75C49 42.35 48.44 41 47.44 40.02L23.98 16.56C23 15.56 21.65 15 20.25 15Z"
              fill="#FFFFFF"
            />
          </>
        ) : (
          <>
            <rect x="16" y="16" width="9.5" height="32" rx="4.75" fill="#FFFFFF" fillOpacity="0.56" />
            <rect x="38.5" y="16" width="9.5" height="32" rx="4.75" fill="#FFFFFF" fillOpacity="0.72" />
            <path
              d="M20.75 16C18.1266 16 16 18.1266 16 20.75C16 22.02 16.51 23.24 17.42 24.13L39.87 46.58C40.76 47.49 41.98 48 43.25 48C45.8734 48 48 45.8734 48 43.25C48 41.98 47.49 40.76 46.58 39.87L24.13 17.42C23.24 16.51 22.02 16 20.75 16Z"
              fill={`url(#${glass})`}
            />
            <rect
              x="0.75"
              y="0.75"
              width="62.5"
              height="62.5"
              rx="15.25"
              stroke="#FFFFFF"
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />
          </>
        )}
      </svg>
      {showWordmark ? (
        <span
          className={cn(
            "truncate font-semibold leading-none text-text-primary",
            WORDMARK_SIZES[wordmarkSize],
            wordmarkClassName,
          )}
        >
          NUBBI
        </span>
      ) : null}
    </div>
  );
}
