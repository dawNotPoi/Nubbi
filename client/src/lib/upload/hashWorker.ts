import SparkMD5 from "spark-md5";
import { FULL_HASH_THRESHOLD_BYTES } from "@/lib/upload/hashPolicy";

const FULL_HASH_CHUNK_SIZE = 2 * 1024 * 1024; // 完整摘要按 2 MB 分段读取。
const SAMPLE_SIZE = 1 * 1024 * 1024; // 每个采样点读取 1 MB。
const MIDDLE_SAMPLE_COUNT = 12; // 首尾之间等距取样。

/**
 * 读取单段数据，文件读取失败时将错误传给摘要流程。
 * @param blob 当前待计算的数据片段。
 * @returns 读取完成的二进制缓冲区。
 */
const readAsArrayBuffer = (blob: Blob): Promise<ArrayBuffer> => {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (result instanceof ArrayBuffer) {
        resolve(result);
        return;
      }
      reject(new Error("File chunk read failed"));
    };
    reader.onerror = () => reject(reader.error ?? new Error("File read error"));
    reader.readAsArrayBuffer(blob);
  });
};

/**
 * 按顺序分块计算小文件的完整摘要，限制单次读取的大小。
 * @param file 待校验的文件。
 * @returns 完整文件的摘要。
 */
const calculateFullHash = async (file: File): Promise<string> => {
  const spark = new SparkMD5.ArrayBuffer();
  const chunkCount = Math.ceil(file.size / FULL_HASH_CHUNK_SIZE);

  for (let index = 0; index < chunkCount; index++) {
    const start = index * FULL_HASH_CHUNK_SIZE;
    const end = Math.min(start + FULL_HASH_CHUNK_SIZE, file.size);
    const buffer = await readAsArrayBuffer(file.slice(start, end));
    spark.append(buffer);
    postMessage({ percentage: Math.round(((index + 1) / chunkCount) * 100) });
  }

  return spark.end();
};

/**
 * 按文件大小、首段、中间等距采样和末段的顺序计算大文件摘要。
 * @param file 需要计算采样摘要的文件。
 * @returns 按采样顺序合并计算的摘要。
 */
const calculateSampledHash = async (file: File): Promise<string> => {
  const spark = new SparkMD5.ArrayBuffer();

  // 采样字节相同而文件大小不同时，摘要仍可区分。
  const meta = new TextEncoder().encode(String(file.size));
  spark.append(meta.buffer);

  const positions: Array<[number, number]> = [];

  positions.push([0, SAMPLE_SIZE]);

  const middleStart = SAMPLE_SIZE;
  const middleEnd = file.size - SAMPLE_SIZE;
  for (let i = 0; i < MIDDLE_SAMPLE_COUNT; i++) {
    const offset = Math.floor(middleStart + (i / MIDDLE_SAMPLE_COUNT) * (middleEnd - middleStart));
    positions.push([offset, offset + SAMPLE_SIZE]);
  }

  positions.push([file.size - SAMPLE_SIZE, file.size]);

  const total = positions.length;
  for (let i = 0; i < total; i++) {
    const [start, end] = positions[i];
    const buffer = await readAsArrayBuffer(file.slice(start, end));
    spark.append(buffer);
    postMessage({ percentage: Math.round(((i + 1) / total) * 100) });
  }

  return spark.end();
};

/**
 * 将摘要计算留在工作线程，逐段向上传任务报告进度。
 * @param event 主线程发来的待上传文件。
 * @returns 通过消息通知进度、摘要或错误。
 */
onmessage = (event: MessageEvent<File>): void => {
  const file = event.data;
  const calculate =
    file.size < FULL_HASH_THRESHOLD_BYTES ? calculateFullHash : calculateSampledHash;

  calculate(file)
    .then((hash) => {
      postMessage({ percentage: 100, hash });
    })
    .catch((error) => {
      postMessage({
        error: error instanceof Error ? error.message : "File hash calculation failed",
      });
    });
};
