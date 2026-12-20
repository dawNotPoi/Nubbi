import { useDraftValue } from "@/hooks/useDraftValue";
import { useIsMobile } from "@/hooks/useIsMobile";
import type { NoteWithContent } from "@/api/note";
import NoteCoverUpload from "./NoteCoverUpload";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { type ReactElement, useCallback, useState, type FormEvent } from "react";
import { NOTE_COVER_OPTIONS } from "../noteDefaults";

type NoteCoverData = Pick<NoteWithContent, "cover">;

type NoteCoverUpdate = {
  cover: NoteCoverData["cover"];
};

type NoteCoverProps = {
  data: NoteCoverData;
  editorOpen: boolean;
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
  onEditorOpenChange,
  onUpdate,
}: NoteCoverProps): ReactElement {
  const mobile = useIsMobile();
  const [cover, setCover] = useDraftValue(data.cover);
  const [coverLink, setCoverLink] = useState("");

  /**
   * 放弃本次封面选择并关闭面板。
   * @returns 无返回值。
   */
  const handleCancel = (): void => {
    onEditorOpenChange(false);
  };

  /**
   * @param nextCover 已选封面地址，空串表示移除。
   * @returns 无返回值。
   */
  const updateCover = useCallback(
    (nextCover: NoteCoverData["cover"]): void => {
      setCover(nextCover);
      onUpdate({ cover: nextCover });
    },
    [onUpdate, setCover],
  );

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
          <NoteCoverUpload
            onFinish={(url: string) => {
              updateCover(url);
            }}
            onPreRender={(preUrl: string) => {
              setCover(preUrl);
            }}
          />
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
      {coverModal}
    </>
  );
}
