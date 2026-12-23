import { type ReactElement, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Globe, Link2, Link2Off, Mail, Pencil, X } from "lucide-react";
import { SiGithub } from "react-icons/si";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEditorMode } from "../../editorModeContext";

/** 浮条只接收当前链接可用的操作，所需权限由正文组件判断。 */
export interface LinkActionsProps {
  href: string;
  onOpen?: () => void;
  onApply?: (value: string | null) => void;
}

/** 只用网址的真实主机名识别站点，避免把其他网页参数中的域名当成站点图标。 */
function addressIcon(href: string): ReactElement {
  try {
    const { protocol, hostname } = new URL(href);
    if (protocol === "mailto:") return <Mail aria-hidden="true" />;
    if (protocol === "https:" || protocol === "http:") {
      if (hostname === "github.com" || hostname.endsWith(".github.com")) {
        return <SiGithub aria-hidden="true" />;
      }
      return <Globe aria-hidden="true" />;
    }
  } catch {
    // 相对地址和页内锚点不依赖当前站点补全，统一使用链环。
  }
  return <Link2 aria-hidden="true" />;
}

/**
 * 浮条的编辑草稿和复制反馈随链接地址切换而重置。
 * @param props 地址及其打开、修改能力。
 * @returns 当前可用的操作或原位编辑控件。
 */
export default function LinkActions({ href, onOpen, onApply }: LinkActionsProps): ReactElement {
  const { onNotify } = useEditorMode();
  const [draft, setDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const address = href.replace(/^https?:\/\/(?:www\.)?/i, "");

  // 输入框卸载后立即接回焦点，否则草稿对话框会先将焦点收回弹窗根节点。
  useLayoutEffect(() => {
    if (!restoreFocus.current) return;
    restoreFocus.current = false;
    editButton.current?.focus({ preventScroll: true });
  }, [draft]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  /** 剪贴板受权限或上下文限制时，不提前展示成功状态。 */
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
    } catch {
      onNotify?.({ tone: "error", message: "复制失败，请手动复制链接" });
    }
  };

  const cancel = (): void => {
    restoreFocus.current = true;
    setDraft(null);
  };

  if (onApply && draft !== null) {
    return (
      <div
        className="flex min-w-0 items-center gap-1"
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            cancel();
          }
        }}
      >
        <Input
          aria-label="链接地址"
          className="h-7 w-64 min-w-0 rounded-compact px-2 text-[13px]"
          autoFocus
          autoComplete="off"
          autoCapitalize="off"
          inputMode="url"
          spellCheck={false}
          placeholder="输入链接地址"
          value={draft}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key !== "Enter" ||
              event.nativeEvent.isComposing ||
              event.nativeEvent.keyCode === 229
            )
              return;
            event.preventDefault();
            if (draft.trim()) onApply(draft.trim());
          }}
        />
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="应用链接"
          title="应用链接"
          disabled={!draft.trim()}
          onClick={() => onApply(draft.trim())}
        >
          <Check />
        </Button>
        <Button variant="ghost" size="icon-xs" aria-label="取消" title="取消" onClick={cancel}>
          <X />
        </Button>
      </div>
    );
  }

  return (
    <>
      <Button
        variant="ghost"
        size="xs"
        className="min-w-0 max-w-56 gap-1.5 font-normal"
        title={href}
        disabled={!onOpen}
        onClick={onOpen}
      >
        {addressIcon(href)}
        <span className="truncate" dir="auto">
          {address || "无效链接"}
        </span>
      </Button>
      <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-border-default" />
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="打开链接"
        title="打开链接"
        disabled={!onOpen}
        onClick={onOpen}
      >
        <ExternalLink />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={copied ? "已复制" : "复制链接"}
        title={copied ? "已复制" : "复制链接"}
        disabled={!href}
        onClick={copy}
      >
        {copied ? <Check className="text-accent-text" /> : <Copy />}
      </Button>
      {onApply && (
        <>
          <Button
            ref={editButton}
            variant="ghost"
            size="icon-xs"
            aria-label="编辑链接"
            title="编辑链接"
            onClick={() => setDraft(href)}
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="移除链接"
            title="移除链接"
            onClick={() => onApply(null)}
          >
            <Link2Off />
          </Button>
        </>
      )}
    </>
  );
}
