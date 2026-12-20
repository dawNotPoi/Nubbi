import { Button } from "@base-ui/react/button";
import { Dialog } from "@base-ui/react/dialog";
import { Input } from "@base-ui/react/input";
import { useEditorMode } from "../../../../editorModeContext";
import { ArrowLeft, ArrowRight, Ellipsis, ImagePlus, SlidersHorizontal, X } from "lucide-react";
import type { ReactElement } from "react";
import { ImageStrip } from "../ImageStrip";
import ImagePopoverContent from "./ImagePopoverContent";
import type { ImageSelection, ImageControls } from "./useImageBlock";

const PANEL_TITLES = {
  manage: "管理图片",
  details: "替代文本",
  actions: "图片操作",
  replace: "替换图片",
  add: "添加图片",
} as const;

interface ImageManagementProps {
  selection: ImageSelection;
  controls: ImageControls;
}

/**
 * 单图、图片集和空占位共用一个受控入口，切换操作时保留所属图片块。
 * @param props 当前图片与上传、编辑和排序操作。
 * @returns 按当前布局承载的图片管理面板。
 */
export function ImageManagement({ selection, controls }: ImageManagementProps): ReactElement {
  const { components, mode } = useEditorMode();
  const ImagePanel = components?.ImagePanel;
  const { gallery, imageSrc, error, item, photos, itemIndex, setItemIndex } = selection;
  const {
    panel,
    mobile,
    openEditor,
    setPanel,
    maxFileSize,
    uploadFiles,
    applySources,
    copyImageUrl,
    deleteNode,
    editAlt,
    moveImage,
    removeItem,
  } = controls;
  const panelTitle = PANEL_TITLES[panel ?? "add"];
  const trigger =
    gallery || imageSrc ? (
      <button
        type="button"
        aria-label={gallery ? "管理图片集" : "更多图片操作"}
        title={gallery ? "管理图片集" : "更多图片操作"}
        className="dn-editor__image-icon"
      >
        {gallery ? <SlidersHorizontal /> : <Ellipsis />}
      </button>
    ) : (
      <button
        type="button"
        aria-label={error ? "重新选择图片" : "添加图片"}
        className="flex min-h-16 w-full items-center justify-center gap-2 rounded-control border border-dashed border-border-button bg-canvas text-sm text-text-muted row-feedback focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <ImagePlus size={20} />
        <span>{error ? error + " · 重新选择" : "添加图片"}</span>
      </button>
    );
  let content: ReactElement | null = null;
  if (panel === "actions") {
    content = (
      <div role="group" aria-label="图片操作" className="grid gap-0.5">
        {!gallery && (
          <>
            <Button className="w-full justify-start" onClick={() => setPanel("replace")}>
              替换图片
            </Button>
            <Button className="w-full justify-start" onClick={() => setPanel("details")}>
              编辑替代文本
            </Button>
          </>
        )}
        <Button
          className="w-full justify-start"
          onClick={() => {
            void copyImageUrl();
            setPanel(null);
          }}
        >
          复制当前图片链接
        </Button>
        <Button className="w-full justify-start text-danger-text" onClick={deleteNode}>
          {gallery ? "删除图片集" : "删除图片"}
        </Button>
      </div>
    );
  } else if (panel === "add" || panel === "replace") {
    content = (
      <ImagePopoverContent
        maxFileSize={maxFileSize}
        multiple={panel === "add"}
        onFiles={uploadFiles}
        onLinks={(urls) => applySources(urls.map((url) => ({ src: url })))}
      />
    );
  } else if (panel === "manage") {
    content = (
      <div className="grid min-w-0 gap-3 p-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">{mobile ? "当前图片" : "管理图片集"}</span>
          <span className="ml-auto text-xs tabular-nums text-text-muted">
            {itemIndex + 1} / {photos.length}
          </span>
          <Button
            className="dn-editor__image-icon"
            aria-label="更多图片集操作"
            title="更多图片集操作"
            onClick={() => setPanel("actions")}
          >
            <Ellipsis />
          </Button>
        </div>
        <ImageStrip photos={photos} index={itemIndex} onSelect={setItemIndex} label="管理缩略图" />
        <label className="grid gap-1 text-xs text-text-muted">
          替代文本
          <Input value={item.alt ?? ""} onChange={(event) => editAlt(event.target.value)} />
        </label>
        <div className="flex items-center gap-1 border-t border-border-row pt-2">
          <Button
            className="dn-editor__image-icon"
            aria-label="前移当前图片"
            title="前移"
            disabled={!itemIndex}
            onClick={() => moveImage(itemIndex - 1)}
          >
            <ArrowLeft />
          </Button>
          <Button
            className="dn-editor__image-icon"
            aria-label="后移当前图片"
            title="后移"
            disabled={itemIndex === photos.length - 1}
            onClick={() => moveImage(itemIndex + 1)}
          >
            <ArrowRight />
          </Button>
          <Button
            className="ml-auto border border-border-button"
            onClick={() => setPanel("replace")}
          >
            替换图片
          </Button>
          <Button className="text-danger-text" onClick={removeItem}>
            移除
          </Button>
        </div>
      </div>
    );
  } else if (panel === "details" && item) {
    content = (
      <form
        className="grid gap-3 p-1"
        onSubmit={(event) => {
          event.preventDefault();
          editAlt(String(new FormData(event.currentTarget).get("alt") ?? ""));
        }}
      >
        <label className="grid gap-1 text-sm">
          替代文本
          <Input name="alt" defaultValue={item.alt ?? ""} placeholder="描述画面内容" />
        </label>
        <Button type="submit" className="dn-editor__image-apply justify-self-end">
          保存
        </Button>
      </form>
    );
  }
  const body = (
    <div className="dn-editor__image-panel" data-editor-mode={mode}>
      {content}
    </div>
  );
  if (ImagePanel) {
    return (
      <ImagePanel
        open={panel !== null}
        touch={mobile}
        title={panelTitle}
        compact={panel === "actions"}
        onOpenChange={openEditor}
        trigger={trigger}
      >
        {body}
      </ImagePanel>
    );
  }
  return (
    <Dialog.Root open={panel !== null} onOpenChange={openEditor}>
      <Dialog.Trigger render={trigger} />
      <Dialog.Portal>
        <Dialog.Backdrop className="dn-editor__image-backdrop" />
        <Dialog.Popup className="dn-editor__image-dialog" data-editor-mode={mode}>
          <div className="flex items-center justify-between">
            <Dialog.Title className="font-medium">{panelTitle}</Dialog.Title>
            <Dialog.Close className="dn-editor__image-icon" aria-label="关闭图片操作">
              <X />
            </Dialog.Close>
          </div>
          {body}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
