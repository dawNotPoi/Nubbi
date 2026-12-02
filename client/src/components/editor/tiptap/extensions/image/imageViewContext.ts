import { createContext } from "react";

/** 预览仅引用已有图片地址，不写入文档。 */
export interface PreviewImage {
  src: string;
  alt: string;
  title?: string | null;
}

/** 在同一篇笔记中共享移动端断点和图片预览入口。 */
export const imageViewContext = createContext<{
  mobile: boolean;
  preview: (images: PreviewImage[], index: number, onNavigate: (index: number) => void, trigger: HTMLElement) => void;
} | null>(null);
