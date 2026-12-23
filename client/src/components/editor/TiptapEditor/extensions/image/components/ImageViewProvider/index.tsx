import { useMemo, useRef, useState, type ReactElement, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { imageViewContext, type PreviewImage } from "../../imageViewContext";
import { PhotoViewer, type Album } from "./PhotoViewer";

/**
 * 独立的全屏看图层，编辑器与手机共用同一套缩放和翻页状态。
 * @param props 编辑器内容。
 * @returns 附带模态图片查看器的编辑器。
 */
export default function ImageViewProvider({ children }: { children: ReactNode }): ReactElement {
  const [album, setAlbum] = useState<Album | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const context = useMemo(
    () => ({
      preview: (
        images: PreviewImage[],
        index: number,
        onNavigate: (index: number) => void,
        trigger: HTMLElement,
      ) => {
        opener.current = trigger;
        setAlbum({ images, index, onNavigate });
      },
    }),
    [],
  );
  return (
    <imageViewContext.Provider value={context}>
      {children}
      <Dialog.Root
        open={!!album}
        onOpenChange={(open) => {
          if (!open) setAlbum(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Popup
            initialFocus={closeButton}
            finalFocus={opener}
            className="dn-editor__photo-viewer fixed inset-0 flex h-dvh w-full flex-col outline-none"
            onClick={(event) => event.stopPropagation()}
          >
            <Dialog.Title className="sr-only">图片预览</Dialog.Title>
            {album && (
              <PhotoViewer album={album} closeRef={closeButton} close={() => setAlbum(null)} />
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </imageViewContext.Provider>
  );
}
