/** 压缩包扩展名，用于文件类型展示与预览判断。 */
export const ARCHIVE_EXTENSIONS = new Set(["zip", "rar", "7z", "tar", "gz", "bz2", "xz", "tgz"]);
/** 图像扩展名，用于文件类型展示与预览判断。 */
export const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "svg",
  "bmp",
  "ico",
  "avif",
  "tiff",
]);
/** 视频扩展名，用于文件类型展示与预览判断。 */
export const VIDEO_EXTENSIONS = new Set(["mp4", "mov", "avi", "mkv", "webm", "m4v", "flv", "wmv"]);
/** 音频扩展名，用于文件类型展示与预览判断。 */
export const AUDIO_EXTENSIONS = new Set(["mp3", "wav", "ogg", "flac", "aac", "m4a"]);
/** 纯文本与代码扩展名，用于文件类型展示与预览判断。 */
export const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "json",
  "js",
  "jsx",
  "ts",
  "tsx",
  "css",
  "scss",
  "less",
  "html",
  "htm",
  "xml",
  "yml",
  "yaml",
  "csv",
  "log",
  "sql",
  "sh",
  "bat",
  "ps1",
  "java",
  "kt",
  "go",
  "rs",
  "py",
  "rb",
  "php",
  "c",
  "cc",
  "cpp",
  "h",
  "hpp",
  "vue",
  "svelte",
  "ini",
  "conf",
  "properties",
]);
/** 文字处理文档扩展名，用于文件类型展示与预览判断。 */
export const WORD_EXTENSIONS = new Set(["doc", "docx", "odt"]);
/** 电子表格扩展名，用于文件类型展示与预览判断。 */
export const SHEET_EXTENSIONS = new Set(["xls", "xlsx", "ods"]);
/** 演示文稿扩展名，用于文件类型展示与预览判断。 */
export const SLIDE_EXTENSIONS = new Set(["ppt", "pptx", "odp"]);
