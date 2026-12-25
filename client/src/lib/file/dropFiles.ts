/**
 * 首页与文件库只接收直接拖入的普通文件。必须在原生 drop 事件结束前读取对象，不进入本地目录。
 * @param transfer 浏览器提供的拖入数据。
 * @returns 可以上传的文件与被跳过的目录标记。
 */
export function readDroppedFiles(transfer: DataTransfer): {
  files: File[];
  skippedFolders: boolean;
} {
  const files: File[] = [];
  let skippedFolders = false;
  const items = Array.from(transfer.items ?? []).filter((item) => item.kind === "file");
  if (items.length) {
    for (const item of items) {
      const entry = item.webkitGetAsEntry?.();
      if (entry?.isDirectory) {
        skippedFolders = true;
        continue;
      }
      const file = item.getAsFile();
      if (file?.webkitRelativePath) skippedFolders = true;
      else if (file) files.push(file);
    }
  } else {
    for (const file of Array.from(transfer.files)) {
      if (file.webkitRelativePath) skippedFolders = true;
      else files.push(file);
    }
  }
  return { files, skippedFolders };
}
