import { NodeViewContent, NodeViewProps, NodeViewWrapper } from "@tiptap/react";
import { Select } from "@/components/ui/select";
import { ChevronRight, Copy } from "lucide-react";
import React, { useCallback, useState } from "react";
import MermaidPreview from "./components/MermaidPreview";

import {
  CODE_BLOCK_LANGUAGES,
  MAX_HIGHLIGHT_LENGTH,
  normalizeCodeBlockLanguage,
} from "./languages";
import type { CodeBlockOptions } from "./types";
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
  extension,
  getPos,
}) => {
  const selectedLanguage = normalizeCodeBlockLanguage(node.attrs.language);
  const [isExpanded, setIsExpanded] = useState(() => {
    const initialSource = node.textContent;
    return initialSource.length === 0 || !/[\r\n]/.test(initialSource);
  });
  const options = extension.options as CodeBlockOptions;
  const isEditable = editor.isEditable;
  const source = node.textContent;
  const isMermaid = selectedLanguage === "mermaid";
  const canCollapse = /[\r\n]/.test(source);
  const isSourceVisible = isExpanded || !canCollapse;
  const summary = isSourceVisible ? "" : source.match(/^[^\S\r\n]*\S[^\r\n]*/m)?.[0];

  const handleLanguageChange = useCallback(
    (newLanguage: string) => {
      const normalizedLanguage = normalizeCodeBlockLanguage(newLanguage);
      updateAttributes({
        language: normalizedLanguage,
      });
    },
    [updateAttributes],
  );

  const handleCopy = useCallback(() => {
    const codeContent = node.textContent;
    if (codeContent) {
      navigator.clipboard
        .writeText(codeContent)
        .then(() => {
          options.onCopy?.(codeContent);
        })
        .catch((err) => {
          console.error("Copy failed:", err);
        });
    }
  }, [node.textContent, options]);

  const handleExpand = useCallback(() => {
    setIsExpanded(true);

    if (!isEditable) return;

    requestAnimationFrame(() => {
      const position = getPos();
      if (typeof position === "number") {
        editor
          .chain()
          .focus(position + 1)
          .run();
      }
    });
  }, [editor, getPos, isEditable]);

  const handleToggleExpanded = useCallback(() => {
    if (isExpanded) {
      setIsExpanded(false);
      return;
    }

    handleExpand();
  }, [handleExpand, isExpanded]);

  const handleMermaidRenderError = useCallback(() => {
    setIsExpanded(true);
  }, []);

  return (
    <NodeViewWrapper
      className="blockCodeWrapper group rounded-panel pb-3"
      data-language={selectedLanguage}
      data-expanded={isSourceVisible ? "true" : "false"}
    >
      <header contentEditable={false} className="toolbar flex items-center px-2 py-2">
        {canCollapse ? (
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "收起代码" : "展开代码"}
            className="codeToolbarButton flex size-[28px] shrink-0 items-center justify-center overflow-hidden rounded-compact p-1"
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
          {isEditable ? (
            <Select
              aria-label="代码语言"
              className="codeToolbarSelect h-[28px] w-32 overflow-hidden rounded-compact text-[13px]"
              value={selectedLanguage}
              onValueChange={(value) => {
                handleLanguageChange(value);
              }}
              options={[...CODE_BLOCK_LANGUAGES]}
            />
          ) : (
            <span className="px-2 text-xs uppercase tracking-wide text-text-subtle">
              {selectedLanguage}
            </span>
          )}
          <button
            type="button"
            aria-label="复制代码"
            className="codeToolbarButton flex size-[28px] items-center justify-center overflow-hidden rounded-compact p-1"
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
