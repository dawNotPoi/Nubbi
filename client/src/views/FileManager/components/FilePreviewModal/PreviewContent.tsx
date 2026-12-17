import type { FileEntryItem } from "@shared/contracts/file";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileWarning, Presentation } from "lucide-react";
import { useEffect, useState, type ReactElement } from "react";
import { loadPreview, type PreviewState } from "./previewDocument";

/**
 * 当前文件独立加载。切换记录时用文件 ID 重建内容区，保留弹窗焦点。
 * @param props 预览中的文件记录。
 * @returns 当前文件的加载、预览或降级提示。
 */
export default function PreviewContent({ record }: { record: FileEntryItem }): ReactElement | null {
  const [previewState, setPreviewState] = useState<PreviewState>({ mode: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    let imageUrl: string | undefined;
    void loadPreview(record, controller.signal)
      .then((result) => {
        if (result.mode === "image") imageUrl = result.objectUrl;
        if (!controller.signal.aborted) setPreviewState(result);
        else if (imageUrl) URL.revokeObjectURL(imageUrl);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setPreviewState({
          mode: "unsupported",
          message: error instanceof Error ? error.message : "文件预览失败，请稍后重试。",
        });
      });
    return () => {
      controller.abort();
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [record]);

  switch (previewState.mode) {
    case "loading":
      return (
        <div className="flex h-[min(520px,60dvh)] items-center justify-center">
          <Spinner className="size-7" />
        </div>
      );
    case "image":
      return (
        <div className="flex min-h-[min(520px,60dvh)] items-center justify-center rounded-panel bg-bg-panel p-4">
          <img
            src={previewState.objectUrl}
            alt={record.name || "preview"}
            className="max-h-[62vh] max-w-full rounded-control object-contain shadow-sm"
          />
        </div>
      );
    case "pdf":
      return (
        <iframe
          key={previewState.src}
          title={record.name || "pdf-preview"}
          src={previewState.src}
          className="h-[70vh] w-full rounded-panel border border-border-row bg-surface"
        />
      );
    case "video":
      return (
        <div className="flex min-h-[min(520px,60dvh)] items-center justify-center rounded-panel bg-black p-4">
          <video
            key={previewState.src}
            src={previewState.src}
            controls
            preload="metadata"
            className="max-h-[62vh] max-w-full rounded-control"
          />
        </div>
      );
    case "audio":
      return (
        <div className="flex min-h-[320px] items-center justify-center rounded-panel bg-bg-panel">
          <audio
            key={previewState.src}
            src={previewState.src}
            controls
            preload="metadata"
            className="w-full max-w-[560px]"
          />
        </div>
      );
    case "html":
      return (
        <div className="space-y-3">
          {previewState.note ? (
            <div className="rounded-control border border-border-row bg-bg-panel px-4 py-3 text-sm text-text-muted">
              {previewState.note}
            </div>
          ) : null}
          <article
            className="prose prose-slate dark:prose-invert max-w-none rounded-panel border border-border-row bg-surface px-6 py-5"
            dangerouslySetInnerHTML={{ __html: previewState.html }}
          />
        </div>
      );
    case "sheet":
      return (
        <div className="rounded-panel border border-border-row bg-surface px-4 py-3">
          <Tabs defaultValue={previewState.sheets[0]?.key}>
            <TabsList>
              {previewState.sheets.map((sheet) => (
                <TabsTrigger key={sheet.key} value={sheet.key}>
                  {sheet.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {previewState.sheets.map((sheet) => (
              <TabsContent key={sheet.key} value={sheet.key}>
                <div
                  className="overflow-auto rounded-control border border-border-row bg-surface p-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border-row [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:border-border-button [&_th]:bg-bg-panel [&_th]:px-3 [&_th]:py-2"
                  dangerouslySetInnerHTML={{ __html: sheet.html }}
                />
              </TabsContent>
            ))}
          </Tabs>
        </div>
      );
    case "slide":
      return (
        <div className="space-y-3">
          {previewState.note ? (
            <div className="rounded-control border border-border-row bg-bg-panel px-4 py-3 text-sm text-text-muted">
              {previewState.note}
            </div>
          ) : null}
          {previewState.slides.length > 0 ? (
            previewState.slides.map((slide, index) => (
              <section
                key={`${record._id}-slide-${index + 1}`}
                className="rounded-panel border border-border-row bg-surface p-5"
              >
                <div className="mb-3 flex items-center gap-2 text-sm font-medium text-text-muted">
                  <Presentation className="size-4" />第 {index + 1} 页
                </div>
                <pre className="whitespace-pre-wrap break-words font-sans text-[14px] leading-7 text-text-primary">
                  {slide}
                </pre>
              </section>
            ))
          ) : (
            <div className="rounded-panel border border-dashed border-border-button bg-bg-panel px-6 py-10 text-center text-text-muted">
              未提取到可预览的幻灯片文本内容
            </div>
          )}
        </div>
      );
    case "text":
      return (
        <div className="space-y-3">
          {previewState.note ? (
            <div className="rounded-control border border-border-row bg-bg-panel px-4 py-3 text-sm text-text-muted">
              {previewState.note}
            </div>
          ) : null}
          <div className="overflow-auto rounded-panel border border-border-row bg-surface p-5">
            <pre className="whitespace-pre-wrap break-words font-mono text-[13px] leading-6 text-text-primary">
              {previewState.text}
            </pre>
          </div>
        </div>
      );
    case "unsupported":
      return (
        <div className="space-y-4">
          <div className="flex min-h-[220px] flex-col items-center justify-center rounded-panel border border-dashed border-border-button bg-bg-panel px-6 text-center">
            <FileWarning className="mb-4 size-10 text-text-subtle" />
            <div className="text-base font-medium text-text-primary">当前文件无法解析预览</div>
            <div className="mt-2 max-w-[520px] text-sm leading-6 text-text-muted">
              {previewState.message}
            </div>
          </div>
        </div>
      );
    default:
      return null;
  }
}
