import { useMemo, useRef, useState, type ReactElement, type ReactNode } from "react";
import { Dialog, DialogPopup, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/useIsMobile";
import { imageViewContext, type PreviewImage } from "../../imageViewContext";
import { PhotoViewer, type Album } from "./PhotoViewer";

/**
 * 独立的全屏看图层，编辑器与手机共用同一套缩放和翻页状态。
 * @param props 编辑器内容。
 * @returns 附带模态图片查看器的编辑器。
 */
export default function ImageViewProvider({ children }: { children: ReactNode }): ReactElement {
  const mobile = useIsMobile();
  const [album, setAlbum] = useState<Album | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const context = useMemo(
    () => ({
      mobile,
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
    [mobile],
  );
  return (
    <imageViewContext.Provider value={context}>
      {children}
      <Dialog
        open={!!album}
        onOpenChange={(open) => {
          if (!open) setAlbum(null);
        }}
      >
        <DialogPortal>
          <DialogPopup
            initialFocus={closeButton}
            finalFocus={opener}
            className="fixed inset-0 z-[1250] flex h-dvh w-full flex-col bg-[var(--photo-viewer-surface)] text-[var(--photo-viewer-ink)] outline-none"
            onClick={(event) => event.stopPropagation()}
          >
            <DialogTitle className="sr-only">图片预览</DialogTitle>
            {album && (
              <PhotoViewer album={album} closeRef={closeButton} close={() => setAlbum(null)} />
            )}
          </DialogPopup>
        </DialogPortal>
      </Dialog>
    </imageViewContext.Provider>
  );
}
