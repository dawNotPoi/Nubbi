import { type ReactElement, useEffect, useState, useSyncExternalStore } from "react";

let initializedTheme: "default" | "dark" | undefined;
const MERMAID_RENDER_DELAY_MS = 200;
const MERMAID_FONT_FAMILY = 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';

/**
 * 仅有图表的页面需要在宿主切换外观时重新渲染 SVG。
 * @param notify 根节点配色更新后的刷新回调。
 * @returns 解除主题监听的函数。
 */
function observeTheme(notify: () => void): () => void {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true });
  const system = window.matchMedia?.("(prefers-color-scheme: dark)");
  system?.addEventListener("change", notify);
  return () => {
    observer.disconnect();
    system?.removeEventListener("change", notify);
  };
}

/** 优先采用宿主实际生效的配色，跟随系统时读取媒体偏好。 */
function isDarkTheme(): boolean {
  const scheme = getComputedStyle(document.documentElement).colorScheme;
  if (scheme === "light" || scheme === "dark") return scheme === "dark";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

/**
 * @param theme 当前界面明暗对应的图表主题。
 * @returns 复用同一渲染器，明暗切换时更新生成 SVG 的颜色。
 */
const loadMermaid = async (theme: "default" | "dark") => {
  const { default: mermaid } = await import("mermaid");

  if (initializedTheme !== theme) {
    mermaid.initialize({
      startOnLoad: false,
      suppressErrorRendering: true,
      securityLevel: "strict",
      theme,
      themeVariables: {
        fontFamily: MERMAID_FONT_FAMILY,
      },
    });
    initializedTheme = theme;
  }

  return mermaid;
};

interface MermaidPreviewProps {
  onRenderError?: () => void;
  source: string;
}

type MermaidRenderStatus = "empty" | "loading" | "ready" | "error";

/**
 * @param props 图表源码与出错回调。
 * @returns 不改动笔记源码的图表预览。
 */
const MermaidPreview = ({ onRenderError, source }: MermaidPreviewProps): ReactElement | null => {
  const dark = useSyncExternalStore(observeTheme, isDarkTheme, () => false);
  const [svg, setSvg] = useState("");
  const [status, setStatus] = useState<MermaidRenderStatus>("empty");

  useEffect(() => {
    let cancelled = false;

    /** 在源码或明暗变化后更新图表，忽略过期渲染。 */
    const render = async () => {
      if (!source.trim()) {
        setSvg("");
        setStatus("empty");
        return;
      }

      setStatus("loading");

      try {
        const mermaid = await loadMermaid(dark ? "dark" : "default");
        if (cancelled) return;

        const id = `mermaid-preview-${Math.random().toString(36).slice(2)}`;
        const result = await mermaid.render(id, source);

        if (cancelled) return;

        setSvg(result.svg);
        setStatus("ready");
      } catch {
        if (cancelled) return;

        setSvg("");
        setStatus("error");
        onRenderError?.();
      }
    };

    const timeout = window.setTimeout(() => {
      void render();
    }, MERMAID_RENDER_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [dark, onRenderError, source]);

  if (status === "empty") return null;

  if (status === "error") {
    return (
      <div
        className="mermaidPreviewStatus rounded-panel border border-destructive-foreground/30 bg-destructive px-4 py-3 text-sm text-destructive-foreground"
        role="alert"
      >
        Mermaid 图形无法渲染，请检查源码语法。
      </div>
    );
  }

  if (!svg) {
    return (
      <div
        aria-label="Mermaid 图形正在渲染"
        className="mermaidPreviewStatus h-24 animate-pulse rounded-panel border border-border-default bg-surface-subtle"
        role="status"
      />
    );
  }

  return (
    <div
      aria-busy={status === "loading"}
      className="mermaidPreview rounded-panel border border-border-default bg-surface-subtle p-4"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
};

export default MermaidPreview;
