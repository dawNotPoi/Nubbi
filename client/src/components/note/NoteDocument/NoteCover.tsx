import { uploadImage } from "@/api/fileAccess";
import { toast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/useIsMobile";
import type { NoteWithContent } from "@/api/note";
import NoteCoverUpload from "./NoteCoverUpload";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { type ReactElement, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { NOTE_COVER_OPTIONS } from "../noteDefaults";

type NoteCoverData = Pick<NoteWithContent, "cover">;

type NoteCoverUpdate = {
  cover: NoteCoverData["cover"];
};

type NoteCoverProps = {
  data: NoteCoverData;
  editorOpen: boolean;
  onUploading?: (uploading: boolean) => void;
  onEditorOpenChange: (open: boolean) => void;
  onUpdate: (newData: NoteCoverUpdate) => void;
};

/**
 * 协调当前封面展示和封面编辑入口。
 * @param props 笔记数据、编辑器开关和属性更新回调。
 * @returns 笔记封面区域。
 */
export default function NoteCover({
  data,
  editorOpen,
  onUploading,
  onEditorOpenChange,
  onUpdate,
}: NoteCoverProps): ReactElement {
  const mobile = useIsMobile();
  const [preview, setPreview] = useState("");
  const [failed, setFailed] = useState<File>();
  const request = useRef(0);
  const active = useRef<AbortController | null>(null);
  const cover = preview || data.cover;
  useEffect(
    () => () => {
      request.current++;
      active.current?.abort();
    },
    [],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const [coverLink, setCoverLink] = useState("");

  /**
   * 放弃本次封面选择并关闭面板。
   * @returns 无返回值。
   */
  const handleCancel = (): void => {
    onEditorOpenChange(false);
  };

  /** 选择默认图、外链或移除时，旧文件即使上传成功也不得覆盖新选择。 */
  function updateCover(nextCover: string): void {
    request.current++;
    active.current?.abort();
    active.current = null;
    setPreview("");
    setFailed(undefined);
    onUploading?.(false);
    onUpdate({ cover: nextCover });
  }

  /** 本地地址只用于预览，失败直接回到宿主确认的封面。 */
  async function upload(file: File): Promise<void> {
    const id = ++request.current;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setFailed(undefined);
    setPreview(URL.createObjectURL(file));
    onUploading?.(true);
    try {
      const url = await uploadImage(file, controller.signal);
      if (!url) throw new Error("未收到封面地址");
      if (request.current === id) onUpdate({ cover: url });
    } catch (error) {
      if (request.current !== id) return;
      setFailed(file);
      toast.error(error instanceof Error ? error.message : "封面上传失败");
    } finally {
      if (request.current === id) {
        active.current = null;
        setPreview("");
        onUploading?.(false);
      }
    }
  }

  /**
   * @returns 无返回值，打开当前文档的封面编辑器。
   */
  const showModal = useCallback((): void => {
    onEditorOpenChange(true);
  }, [onEditorOpenChange]);

  /**
   * @param event 外链表单的提交事件，应用后保留编辑面板。
   * @returns 无返回值。
   */
  const submitCoverLink = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const nextLink = coverLink.trim();
    if (nextLink) updateCover(nextLink);
  };

  const coverModal = (
    <Modal
      showClose={mobile}
      footer={null}
      maskClosable
      onCancel={handleCancel}
      open={editorOpen}
      width={720}
      title="编辑封面"
    >
      <Tabs defaultValue="default">
        <div className="relative flex items-center max-md:border-b max-md:border-border-row">
          <TabsList className="min-w-0 flex-1 max-md:border-none">
            <TabsTrigger value="default">默认</TabsTrigger>
            <TabsTrigger value="link">链接</TabsTrigger>
            <TabsTrigger value="upload">上传</TabsTrigger>
          </TabsList>
          {cover ? (
            <button
              className="min-h-11 min-w-11 shrink-0 rounded-compact px-2 py-1 text-sm text-text-muted transition tool-feedback hover:text-text-primary md:absolute md:right-0 md:-top-12 md:min-h-0 md:min-w-0 md:text-text-subtle"
              onClick={() => {
                updateCover("");
                onEditorOpenChange(false);
              }}
              type="button"
            >
              {mobile ? "移除封面" : "移除"}
            </button>
          ) : null}
        </div>
        <TabsContent value="default">
          <div className="grid h-[240px] grid-cols-2 content-start gap-2 overflow-y-auto sm:h-[200px] sm:grid-cols-4">
            {NOTE_COVER_OPTIONS.map((item, index) => {
              return (
                <button
                  key={item}
                  aria-label={`选择封面 ${index + 1}`}
                  aria-pressed={cover === item}
                  onClick={() => {
                    updateCover(item);
                  }}
                  className="h-20 overflow-hidden rounded-compact focus-visible:ring-2 focus-visible:ring-focus-ring aria-pressed:ring-2 aria-pressed:ring-brand"
                  type="button"
                >
                  <img
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                    src={item}
                    alt=""
                  />
                </button>
              );
            })}
          </div>
        </TabsContent>
        <TabsContent value="link">
          <form className="space-y-4" onSubmit={submitCoverLink}>
            <Input
              aria-label="封面图片链接"
              onChange={(event) => setCoverLink(event.target.value)}
              placeholder="输入图片链接"
              value={coverLink}
            />
            <div className="text-center">
              <Button className="w-1/2 max-md:min-h-11" variant="primary" type="submit">
                应用
              </Button>
            </div>
          </form>
        </TabsContent>
        <TabsContent value="upload">
          <NoteCoverUpload onUpload={upload} />
          {failed && (
            <Button variant="ghost" onClick={() => void upload(failed)}>
              上传失败 · 重试
            </Button>
          )}
        </TabsContent>
      </Tabs>
    </Modal>
  );

  return (
    <>
      {cover ? (
        <div className="note-document__cover group/cover relative overflow-hidden bg-surface-subtle">
          <Button
            variant="outline"
            size="sm"
            className="absolute right-2 bottom-2 z-10 min-h-8 bg-surface text-xs motion-safe:transition-opacity max-md:min-h-11 md:pointer-fine:opacity-0 md:pointer-fine:group-hover/cover:opacity-100 md:pointer-fine:group-focus-within/cover:opacity-100 pointer-coarse:min-h-11"
            onClick={showModal}
          >
            编辑封面
          </Button>
          <img className="h-full w-full object-cover" src={cover || ""} alt="" />
        </div>
      ) : null}
      {failed && !editorOpen && (
        <div role="alert" className="flex justify-center">
          <Button variant="ghost" size="sm" onClick={() => void upload(failed)}>
            封面上传失败 · 重试
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setFailed(undefined)}>
            取消
          </Button>
        </div>
      )}
      {coverModal}
    </>
  );
}
