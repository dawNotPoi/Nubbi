import { createContext } from "react";

/** 预览仅引用已有图片地址，不写入文档。 */
export interface PreviewImage {
  src: string;
  alt: string;
}

/** 在同一编辑器中共享图片预览入口。 */
export const imageViewContext = createContext<{
  preview: (
    images: PreviewImage[],
    index: number,
    onNavigate: (index: number) => void,
    trigger: HTMLElement,
  ) => void;
} | null>(null);
