import { NodeViewContent, type NodeViewProps, NodeViewWrapper } from "@tiptap/react";
import { useEditorMode } from "../../editorModeContext";
import { ChevronRight, Copy } from "lucide-react";
import React, { useCallback, useState } from "react";
import MermaidPreview from "./components/MermaidPreview";

import {
  CODE_BLOCK_LANGUAGES,
  MAX_HIGHLIGHT_LENGTH,
  normalizeCodeBlockLanguage,
} from "./languages";
import "./style.css";

/**
 * 在代码块节点内协调语言选择、代码编辑和图表预览。
 * @param props 编辑器提供的节点、位置和属性更新能力。
 * @returns 代码块的节点视图。
 */
const CodeBlockComponent: React.FC<NodeViewProps> = ({
  node,
  editor,
  updateAttributes,
  getPos,
}) => {
  const selectedLanguage = normalizeCodeBlockLanguage(node.attrs.language);
  const [isExpanded, setIsExpanded] = useState(() => {
    const initialSource = node.textContent;
    return initialSource.length === 0 || !/[\r\n]/.test(initialSource);
  });
  const { mode, editable: isEditable, onNotify, components } = useEditorMode();
  const LanguageSelect = components?.LanguageSelect;
  const source = node.textContent;
  const isMermaid = selectedLanguage === "mermaid";
  const canCollapse = /[\r\n]/.test(source);
  const isSourceVisible = isExpanded || !canCollapse;
  const summary = isSourceVisible ? "" : source.match(/^[^\S\r\n]*\S[^\r\n]*/m)?.[0];

  /** 语言切换只更新属性，不重建代码节点。 */
  const handleLanguageChange = useCallback(
    (newLanguage: string) => {
      const normalizedLanguage = normalizeCodeBlockLanguage(newLanguage);
      updateAttributes({
        language: normalizedLanguage,
      });
    },
    [updateAttributes],
  );

  /** 非安全上下文的浏览器可能完全没有剪贴板接口。 */
  const handleCopy = useCallback(async (): Promise<void> => {
    if (!source) return;
    try {
      await navigator.clipboard.writeText(source);
      onNotify?.({ tone: "success", message: "复制成功" });
    } catch {
      onNotify?.({ tone: "error", message: "复制失败，请手动复制代码" });
    }
  }, [source, onNotify]);

  /** 等待源码区域展开后，再把编辑光标移到第一行。 */
  const handleExpand = useCallback(() => {
    setIsExpanded(true);

    if (!isEditable) return;

    requestAnimationFrame(() => {
      if (editor.isDestroyed || !editor.isEditable) return;
      const position = getPos();
      if (typeof position === "number") {
        editor
          .chain()
          .focus(position + 1)
          .run();
      }
    });
  }, [editor, getPos, isEditable]);

  /** 只改变本地折叠状态，保留源码。 */
  const handleToggleExpanded = useCallback(() => {
    if (isExpanded) {
      setIsExpanded(false);
      return;
    }

    handleExpand();
  }, [handleExpand, isExpanded]);

  /** 图表语法有误时自动展示可修正的源码。 */
  const handleMermaidRenderError = useCallback(() => {
    setIsExpanded(true);
  }, []);

  return (
    <NodeViewWrapper
      className="blockCodeWrapper group rounded-panel pb-3"
      data-language={selectedLanguage}
      data-code-mode={mode}
      data-expanded={isSourceVisible ? "true" : "false"}
    >
      <header contentEditable={false} className="toolbar flex items-center px-2 py-2">
        {canCollapse ? (
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "收起代码" : "展开代码"}
            className="codeToolbarButton tool-feedback flex size-[28px] shrink-0 items-center justify-center overflow-hidden rounded-compact p-1"
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleToggleExpanded}
            title={isExpanded ? "收起代码" : "展开代码"}
          >
            <ChevronRight
              className={`transition-transform ${isExpanded ? "rotate-90" : ""}`}
              size={16}
            />
          </button>
        ) : null}
        <div className="flex-1"></div>
        {isSourceVisible &&
          selectedLanguage !== "plaintext" &&
          source.length > MAX_HIGHLIGHT_LENGTH && (
            <span className="px-2 text-xs text-text-muted">长代码已暂停高亮</span>
          )}
        <div className="codeToolbar flex h-[32px] shrink-0 items-center gap-1 overflow-hidden rounded-control p-0.5">
          {!isEditable ? (
            <span className="px-2 text-xs uppercase tracking-wide text-text-subtle">
              {selectedLanguage}
            </span>
          ) : LanguageSelect ? (
            <LanguageSelect
              aria-label="代码语言"
              className="codeToolbarSelect tool-feedback h-[28px] w-32 overflow-hidden rounded-compact text-[13px]"
              value={selectedLanguage}
              onValueChange={handleLanguageChange}
              options={[...CODE_BLOCK_LANGUAGES]}
            />
          ) : (
            <select
              aria-label="代码语言"
              className="codeToolbarSelect h-7 w-32"
              value={selectedLanguage}
              onChange={(event) => handleLanguageChange(event.target.value)}
            >
              {CODE_BLOCK_LANGUAGES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            aria-label="复制代码"
            disabled={!source}
            className="codeToolbarButton tool-feedback flex size-[28px] items-center justify-center overflow-hidden rounded-compact p-1"
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleCopy}
          >
            <Copy size={16} />
          </button>
        </div>
      </header>
      {canCollapse && !isExpanded ? (
        <pre
          aria-label="展开并编辑代码"
          contentEditable={false}
          className="blockCodeContent blockCodeSummary"
          onClick={handleExpand}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              handleExpand();
            }
          }}
          role="button"
          tabIndex={0}
        >
          {summary || " "}
        </pre>
      ) : null}
      <pre className={`blockCodeContent overflow-x-auto ${isSourceVisible ? "" : "hidden"}`}>
        <NodeViewContent style={{ textWrap: "nowrap" }} />
      </pre>
      {isMermaid ? (
        <div className="px-4 pt-3">
          <MermaidPreview source={source} onRenderError={handleMermaidRenderError} />
        </div>
      ) : null}
    </NodeViewWrapper>
  );
};

export default CodeBlockComponent;
