import { NodeViewContent, type NodeViewProps, NodeViewWrapper } from "@tiptap/react";
import { useEditorMode } from "../../editorModeContext";
import { Check, ChevronDown, ChevronRight, Copy } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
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
  const languages = CODE_BLOCK_LANGUAGES.some(({ value }) => value === selectedLanguage)
    ? [...CODE_BLOCK_LANGUAGES]
    : [{ value: selectedLanguage, label: selectedLanguage }, ...CODE_BLOCK_LANGUAGES];
  const [copied, setCopied] = useState(false);
  const feedback = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(feedback.current), []);
  const { mode, editable: isEditable, onNotify, components } = useEditorMode();
  const LanguageSelect = components?.LanguageSelect;
  const source = node.textContent;
  const isMermaid = selectedLanguage === "mermaid";
  // 只检查前 30 个断行，避免超长源码在每次输入时分配整篇行数组。
  const canCollapse = source.split(/\r\n?|\n/, 31).length > 30;
  const [isExpanded, setIsExpanded] = useState(() => !canCollapse);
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
      setCopied(true);
      window.clearTimeout(feedback.current);
      feedback.current = window.setTimeout(() => setCopied(false), 1600);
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
      className="blockCodeWrapper rounded-panel"
      data-language={selectedLanguage}
      data-code-mode={mode}
      data-expanded={isSourceVisible ? "true" : "false"}
    >
      <header contentEditable={false} className="codeToolbar flex items-center gap-1 px-2 py-0.5">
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
            {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
        ) : null}
        {!isEditable ? (
          <span className="px-2 text-xs text-text-muted">
            {languages.find(({ value }) => value === selectedLanguage)?.label}
          </span>
        ) : LanguageSelect ? (
          <LanguageSelect
            aria-label="代码语言"
            className="codeToolbarSelect tool-feedback h-[28px] w-32 overflow-hidden rounded-compact text-[13px]"
            value={selectedLanguage}
            onValueChange={handleLanguageChange}
            options={languages}
          />
        ) : (
          <select
            aria-label="代码语言"
            className="codeToolbarSelect h-7 w-32"
            value={selectedLanguage}
            onChange={(event) => handleLanguageChange(event.target.value)}
          >
            {languages.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
        <div className="flex-1" />
        {isSourceVisible &&
          selectedLanguage !== "plaintext" &&
          source.length > MAX_HIGHLIGHT_LENGTH && (
            <span className="text-xs text-text-muted">长代码已暂停高亮</span>
          )}
        <button
          type="button"
          aria-label={copied ? "已复制" : "复制代码"}
          disabled={!source}
          className="codeToolbarButton tool-feedback flex h-7 shrink-0 items-center justify-center gap-1 rounded-compact px-1.5 text-xs"
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={handleCopy}
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          <span aria-live="polite">{copied ? "已复制" : "复制"}</span>
        </button>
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
      {isMermaid && <MermaidPreview source={source} onRenderError={handleMermaidRenderError} />}
    </NodeViewWrapper>
  );
};

export default CodeBlockComponent;
