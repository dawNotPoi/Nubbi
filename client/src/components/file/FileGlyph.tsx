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
  const Icon =
    category === "文件夹"
      ? Folder
      : category === "图片"
        ? FileImage
        : category === "视频"
          ? FileVideo
          : category === "音频"
            ? FileAudio
            : category === "压缩包"
              ? FileArchive
              : /\.(csv|xlsx?)$/i.test(item.name)
                ? FileSpreadsheet
                : /\.(json|js|ts|html)$/i.test(item.name)
                  ? FileCode2
                  : /\.md$/i.test(item.name)
                    ? FileType2
                    : category === "文档"
                      ? FileText
                      : File;
  return <Icon className="fileGlyph" data-kind={category} aria-hidden="true" strokeWidth={1.7} />;
}
