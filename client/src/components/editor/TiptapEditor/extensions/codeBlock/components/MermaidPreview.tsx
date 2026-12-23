import { type ReactElement, useEffect, useState, useSyncExternalStore } from "react";

let initializedDarkMode: boolean | undefined;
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

/** Mermaid 在生成 SVG 前计算配色，需要从宿主取得实际色值。 */
function clarityColors(): Record<string, string> {
  const styles = getComputedStyle(document.documentElement);
  const color = (token: string): string => styles.getPropertyValue(token).trim();
  const paper = color("--clarity-gray-0");
  const node = color("--editor-node-bg");
  const border = color("--editor-blue-line");
  const softBorder = color("--editor-node-border-soft");
  const ink = color("--editor-node-ink");
  const line = color("--editor-connector");
  const tint = color("--clarity-blue-50");
  return {
    background: paper,
    primaryColor: node,
    mainBkg: node,
    primaryBorderColor: border,
    nodeBorder: border,
    nodeTextColor: ink,
    primaryTextColor: ink,
    secondaryColor: tint,
    secondaryBorderColor: softBorder,
    secondaryTextColor: ink,
    tertiaryColor: paper,
    tertiaryBorderColor: softBorder,
    tertiaryTextColor: ink,
    clusterBkg: paper,
    clusterBorder: softBorder,
    lineColor: line,
    defaultLinkColor: line,
    edgeLabelBackground: tint,
    textColor: ink,
    actorBkg: node,
    actorBorder: border,
    actorTextColor: ink,
    signalColor: line,
    signalTextColor: ink,
    activationBkgColor: tint,
    activationBorderColor: softBorder,
  };
}

/**
 * @param dark 当前界面是否使用深色主题。
 * @returns 复用同一渲染器，明暗切换时更新生成 SVG 的颜色。
 */
const loadMermaid = async (dark: boolean): Promise<typeof import("mermaid").default> => {
  const { default: mermaid } = await import("mermaid");

  if (initializedDarkMode !== dark) {
    mermaid.initialize({
      startOnLoad: false,
      suppressErrorRendering: true,
      securityLevel: "strict",
      theme: "base",
      // 必须在 Mermaid 测量 foreignObject 前加内边距，否则单字分支会被原来的字框裁掉。
      themeCSS: `
        .node[data-look="neo"] rect, .node[data-look="neo"] polygon,
        .node[data-look="neo"] circle, .node[data-look="neo"] .outer-path {
          filter: drop-shadow(var(--shadow-editor-image));
        }
        .node foreignObject, .node foreignObject div, .nodeLabel, .nodeLabel p {
          background: transparent;
        }
        .edgeLabel, .edgeLabel p { background: transparent; }
        .edgeLabel .labelBkg {
          background: var(--clarity-blue-50);
          padding: 2px 8px;
          border-radius: 6px;
        }
        .edgeLabel span, .edgeLabel p { color: var(--editor-blue-ink); }
        .edgeLabel text, .edgeLabel tspan { fill: var(--editor-blue-ink); }
      `,
      themeVariables: {
        fontFamily: MERMAID_FONT_FAMILY,
        darkMode: dark,
        ...clarityColors(),
      },
    });
    initializedDarkMode = dark;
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
        const mermaid = await loadMermaid(dark);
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
        className="mermaidPreviewStatus h-24 motion-safe:animate-pulse bg-surface-subtle"
        role="status"
      />
    );
  }

  return (
    <div
      aria-busy={status === "loading"}
      className="mermaidPreview p-4"
      contentEditable={false}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
};

export default MermaidPreview;
