import { type ReactElement, ImgHTMLAttributes, useState } from "react";

interface ImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  defaultLink?: string;
}
/**
 * 图片无法加载时切换到指定的备用资源。
 * @param props 图片来源、备用地址及原生图片属性。
 * @returns 带加载失败处理的图片元素。
 */
const Image = ({ src, defaultLink = "/default.jpg", ...props }: ImageProps): ReactElement => {
  const [finalSrc, setFinalSrc] = useState(src || defaultLink);
  /**
   * 原图加载失败时切换到备用地址。
   * @returns 无返回值。
   */
  const handleError = () => {
    if (defaultLink) {
      setFinalSrc(defaultLink);
    }
  };
  return <img src={finalSrc} onError={handleError} {...props} />;
};

export default Image;
