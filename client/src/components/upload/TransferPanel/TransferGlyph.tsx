import { useCallback, useState, type ReactElement } from "react";
import FileGlyph from "@/components/file/FileGlyph";
import { fileCategory } from "@/lib/file/presentation";
import type { UploadTask } from "@/store/atom/uploadTaskAtom";

/**
 * 仅为轻量图片展示缩略图。大文件和解码失败的图片继续使用列表中的类型图标。
 * @param props 传输文件及带点号的扩展名。
 * @returns 固定占位的缩略图或文件图标。
 */
export default function TransferGlyph({
  item,
  suffix,
}: {
  item: UploadTask;
  suffix: string;
}): ReactElement {
  const [failed, setFailed] = useState(false);
  const category = fileCategory(item);
  const preview = !failed && item.thumbnail;

  /** 图片离开面板时释放对应的文件地址，避免随上传历史长期驻留。 */
  const attachImage = useCallback(
    (node: HTMLImageElement | null): (() => void) | undefined => {
      if (!item.thumbnail || !node) return;
      const url = URL.createObjectURL(item.thumbnail);
      node.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [item.thumbnail],
  );

  return (
    <span className="transferGlyph" data-type={category} data-suffix={suffix.toLowerCase()}>
      {preview ? (
        <img alt="" ref={attachImage} decoding="async" onError={() => setFailed(true)} />
      ) : (
        <FileGlyph item={item} />
      )}
    </span>
  );
}
