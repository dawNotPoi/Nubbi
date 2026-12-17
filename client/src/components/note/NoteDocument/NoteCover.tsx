import { useDraftValue } from "@/hooks/useDraftValue";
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
  const [cover, setCover] = useDraftValue(data.cover);
  const [coverLink, setCoverLink] = useState("");

  /**
   * 放弃本次封面选择并关闭面板。
   * @returns 无返回值。
   */
  const handleCancel = () => {
    onEditorOpenChange(false);
  };

  const updateCover = useCallback(
    (nextCover: NoteCoverData["cover"]) => {
      setCover(nextCover);
      onUpdate({ cover: nextCover });
    },
    [onUpdate, setCover],
  );

  const showModal = useCallback(() => {
    onEditorOpenChange(true);
  }, [onEditorOpenChange]);

  /** 提交外链封面并保留原弹窗状态。 */
  const submitCoverLink = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextLink = coverLink.trim();
    if (nextLink) updateCover(nextLink);
  };

  const coverModal = (
    <Modal
      showClose={false}
      footer={null}
      maskClosable
      onCancel={handleCancel}
      open={editorOpen}
      width={720}
      title="编辑封面"
    >
      <div className="relative">
        {cover ? (
          <button
            className="absolute right-0 -top-12 rounded-compact px-2 py-1 text-sm text-text-subtle transition tool-feedback hover:text-text-primary"
            onClick={() => {
              updateCover("");
              onEditorOpenChange(false);
            }}
            type="button"
          >
            移除
          </button>
        ) : null}
        <Tabs defaultValue="default">
          <TabsList>
            <TabsTrigger value="default">默认</TabsTrigger>
            <TabsTrigger value="link">链接</TabsTrigger>
            <TabsTrigger value="upload">上传</TabsTrigger>
          </TabsList>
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
      </div>
    </Modal>
  );

  return (
    <>
      {cover ? (
        <div className="note-document__cover group/cover relative overflow-hidden bg-surface-subtle">
          <Button
            variant="outline"
            size="sm"
            className="absolute right-2 bottom-2 z-10 min-h-8 bg-surface text-xs motion-safe:transition-opacity pointer-fine:opacity-0 pointer-fine:group-hover/cover:opacity-100 pointer-fine:group-focus-within/cover:opacity-100 pointer-coarse:min-h-11"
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
