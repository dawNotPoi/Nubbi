import {
  File,
  Folder,
  FileText,
  FileCode2,
  FileSpreadsheet,
  FileImage,
  FileArchive,
  FileVideo,
  FileAudio,
  FileType2,
} from "lucide-react";
import type { ReactElement } from "react";
import { fileCategory, type FileIdentity } from "@/lib/file/presentation";

/**
 * 图标只标识文件对象，整行的交互状态通过中性色呈现。
 * @param props 文件或目录。
 * @returns 等宽的类型图标。
 */
export default function FileGlyph({ item }: { item: FileIdentity }): ReactElement {
  const category = fileCategory(item);
  const [Icon, glyph] =
    category === "文件夹"
      ? ([Folder, "folder"] as const)
      : category === "图片"
        ? ([FileImage, "image"] as const)
        : category === "视频"
          ? ([FileVideo, "video"] as const)
          : category === "音频"
            ? ([FileAudio, "audio"] as const)
            : category === "压缩包"
              ? ([FileArchive, "archive"] as const)
              : /\.(csv|xlsx?)$/i.test(item.name)
                ? ([FileSpreadsheet, "sheet"] as const)
                : /\.(json|js|ts|html)$/i.test(item.name)
                  ? ([FileCode2, "code"] as const)
                  : /\.md$/i.test(item.name)
                    ? ([FileType2, "markdown"] as const)
                    : category === "文档"
                      ? ([FileText, "document"] as const)
                      : ([File, "file"] as const);
  return (
    <Icon
      className="fileGlyph"
      data-kind={category}
      data-glyph={glyph}
      aria-hidden="true"
      strokeWidth={1.7}
    />
  );
}
