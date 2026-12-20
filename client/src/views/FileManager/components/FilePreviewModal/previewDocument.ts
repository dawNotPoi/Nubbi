import type { FileEntryItem } from "@shared/contracts/file";
import { fetchFilePreviewBlob, fetchFilePreviewStreamUrl } from "@/api/fileAccess";
import JSZip from "jszip";
import mammoth from "mammoth";
import * as XLSX from "xlsx";
import {
  getFileExtension,
  getPreviewCategory,
  resolveFileMimeType,
  type PreviewCategory,
} from "../../model/filePreviewUtils";

/** 解析结果由预览内容区消费，图片地址随当前文件释放。 */
export type PreviewState =
  | { mode: "loading" }
  | { mode: "image"; objectUrl: string }
  | { mode: "pdf" | "video" | "audio"; src: string }
  | { mode: "html"; html: string; note?: string }
  | { mode: "sheet"; sheets: Array<{ key: string; label: string; html: string }> }
  | { mode: "slide"; slides: string[]; note?: string }
  | { mode: "text"; text: string; note?: string }
  | { mode: "unsupported"; message: string };

const OFFICE_PREVIEW_SIZE_LIMIT = 20 * 1024 * 1024;
const STATIC_TAGS = new Set([
  "P",
  "DIV",
  "SPAN",
  "BR",
  "HR",
  "STRONG",
  "EM",
  "B",
  "I",
  "U",
  "S",
  "SUB",
  "SUP",
  "PRE",
  "CODE",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "BLOCKQUOTE",
  "UL",
  "OL",
  "LI",
  "TABLE",
  "THEAD",
  "TBODY",
  "TFOOT",
  "TR",
  "TH",
  "TD",
  "CAPTION",
  "COLGROUP",
  "COL",
  "IMG",
]);

/** 只保留文档转换结果中的静态内容、表格跨度和内嵌位图，不带入外部资源和事件属性。 */
function staticMarkup(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const node of template.content.querySelectorAll("*")) {
    if (!STATIC_TAGS.has(node.tagName)) {
      if (["STYLE", "SCRIPT", "IFRAME", "OBJECT", "TEMPLATE"].includes(node.tagName)) node.remove();
      else node.replaceWith(...node.childNodes);
      continue;
    }
    for (const attribute of Array.from(node.attributes)) {
      const { name, value } = attribute;
      if (
        node.tagName === "IMG" &&
        (name === "alt" ||
          (name === "src" && /^data:image\/(png|jpeg|webp|gif|bmp|avif);base64,/i.test(value)))
      )
        continue;
      if (
        ["TH", "TD"].includes(node.tagName) &&
        ["colspan", "rowspan"].includes(name) &&
        /^\d+$/.test(value)
      )
        continue;
      node.removeAttribute(name);
    }
  }
  return template.innerHTML;
}

/** 还原演示文稿 XML 中的文字实体。 */
const decodeHtml = (value: string): string => {
  const textarea = document.createElement("textarea");
  textarea.innerHTML = value;
  return textarea.value;
};

/** 提取文档静态排版，保留解析提示。 */
const parseDocx = async (buffer: ArrayBuffer) => {
  const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
  return {
    html: staticMarkup(result.value) || "<p>文档内容为空</p>",
    note: result.messages.length > 0 ? "部分样式或内容可能在预览中被简化。" : undefined,
  };
};

/**
 * 每张工作表只生成表格片段，避免页面标题被净化器还原成正文。
 * @param buffer 当前工作簿的二进制内容。
 * @returns 供页签切换的工作表名称和静态表格。
 */
const parseSheet = (buffer: ArrayBuffer): Extract<PreviewState, { mode: "sheet" }>["sheets"] => {
  const workbook = XLSX.read(buffer, { type: "array" });

  return workbook.SheetNames.map((sheetName, index) => ({
    key: `${index}-${sheetName}`,
    label: sheetName,
    html: staticMarkup(
      XLSX.utils.sheet_to_html(workbook.Sheets[sheetName], { header: "", footer: "" }),
    ),
  }));
};

/** 按幻灯片数字序号提取文本。 */
const parsePptxSlides = async (buffer: ArrayBuffer): Promise<string[]> => {
  const zip = await JSZip.loadAsync(buffer);
  const slideEntries = Object.keys(zip.files)
    .filter((key) => /^ppt\/slides\/slide\d+\.xml$/.test(key))
    .sort((left, right) => {
      const leftNo = Number(left.match(/slide(\d+)\.xml$/)?.[1] ?? 0);
      const rightNo = Number(right.match(/slide(\d+)\.xml$/)?.[1] ?? 0);
      return leftNo - rightNo;
    });

  const slides = await Promise.all(
    slideEntries.map(async (entry) => {
      const xml = await zip.files[entry].async("string");
      const matches = Array.from(xml.matchAll(/<a:t>(.*?)<\/a:t>/g));
      const text = matches
        .map((match) => decodeHtml(match[1]))
        .join("\n")
        .trim();

      return text || "该页未提取到可显示文本";
    }),
  );

  return slides;
};

/** 按 UTF-8 解码后检查控制字符，避免把中文和其他多字节文本误判为二进制。 */
async function textPreview(blob: Blob, note?: string): Promise<PreviewState> {
  const bytes = await blob.arrayBuffer();
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const sample = text.slice(0, 512);
    const controls = [...sample].filter(
      (char) => char.charCodeAt(0) < 32 && !"\t\n\r".includes(char),
    );
    if (!sample.includes("\0") && controls.length <= sample.length * 0.2) {
      return { mode: "text", text: text.trim() || "文件内容为空", note };
    }
  } catch {
    // 无法解码的文件继续提供下载入口。
  }
  return { mode: "unsupported", message: "当前文件无法解析为可读文本，请下载后查看。" };
}

/** 保留不支持的 Office 格式和结构化解析失败后的文本降级。 */
async function officePreview(blob: Blob, extension: string): Promise<PreviewState> {
  try {
    if (extension === "docx")
      return { mode: "html", ...(await parseDocx(await blob.arrayBuffer())) };
    if (extension === "xlsx" || extension === "xls") {
      const sheets = parseSheet(await blob.arrayBuffer());
      return sheets.length ? { mode: "sheet", sheets } : { mode: "text", text: "工作簿内容为空" };
    }
    if (extension === "pptx") {
      const slides = await parsePptxSlides(await blob.arrayBuffer());
      return {
        mode: "slide",
        slides,
        note: "已提取 PPTX 中的文本内容进行预览，版式和动画不会保留。",
      };
    }
  } catch {
    return textPreview(blob, "文档解析失败，已切换到文本预览。");
  }
  return textPreview(blob, "当前格式仅提供文本预览。");
}

/** 音视频和 PDF 由浏览器按需读取，避免将整个文件放入内存。 */
const isStream = (kind: PreviewCategory): kind is "audio" | "video" | "pdf" =>
  kind === "audio" || kind === "video" || kind === "pdf";

/**
 * @param file 当前已授权的文件。
 * @param signal 切换文件和关闭弹窗时中断读取。
 * @returns 可直接渲染的结果，图片对象地址由调用方释放。
 */
export async function loadPreview(file: FileEntryItem, signal: AbortSignal): Promise<PreviewState> {
  const initial = getPreviewCategory(file);
  if (isStream(initial)) {
    return { mode: initial, src: (await fetchFilePreviewStreamUrl(file._id, signal)).url };
  }
  if (["word", "sheet", "slide"].includes(initial) && file.size > OFFICE_PREVIEW_SIZE_LIMIT) {
    return {
      mode: "unsupported",
      message: "文件较大，暂不支持在线预览，请下载后在本地应用中查看。",
    };
  }
  const { blob, contentType } = await fetchFilePreviewBlob(file._id, signal);
  signal.throwIfAborted();
  const kind = getPreviewCategory(file, contentType);
  const extension = getFileExtension(file.name);
  if (isStream(kind))
    return { mode: kind, src: (await fetchFilePreviewStreamUrl(file._id, signal)).url };
  if (kind === "image") {
    const type = extension === "svg" ? "image/svg+xml" : resolveFileMimeType(file, contentType);
    const image = type && type !== blob.type ? blob.slice(0, blob.size, type) : blob;
    return { mode: "image", objectUrl: URL.createObjectURL(image) };
  }
  if (kind === "archive") return { mode: "unsupported", message: "压缩包暂不支持在线解压预览。" };
  if (kind === "word" || kind === "sheet" || kind === "slide")
    return officePreview(blob, extension);
  return textPreview(blob);
}
