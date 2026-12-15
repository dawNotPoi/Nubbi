import { createHash, randomUUID } from "node:crypto";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListPartsCommand,
  S3Client,
  UploadPartCommand,
  type ListPartsCommandInput,
  type S3ClientConfig,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import env from "@/lib/env";

/** 文件或上传任务持久化的私有对象定位。 */
export interface ObjectLocation {
  bucket: string;
  objectKey: string;
}

/** 由存储端 ListParts 返回的真实分片，编号从 1 开始。 */
export interface StoredPart {
  partNumber: number;
  etag: string;
  size: number;
}

/** 授权读取时固定呈现方式和响应类型；授权剩余时长可进一步缩短签名有效期。 */
interface SignedReadOptions {
  method: "GET" | "HEAD";
  contentType: string;
  contentDisposition: string;
  signingDate: Date;
  expiresIn?: number;
}

const clientConfig: S3ClientConfig = {
  region: env.S3_REGION,
  forcePathStyle: true,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  },
  // 预签名阶段没有浏览器的分片字节，不能让 SDK 用空载荷为其生成可选校验和。
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
};
const storageClient = new S3Client({ ...clientConfig, endpoint: env.S3_ENDPOINT });
const signingClient = new S3Client({ ...clientConfig, endpoint: env.S3_PUBLIC_ENDPOINT });

/** 将服务端保存的对象定位转换为 S3 命令参数。 */
function objectInput(location: ObjectLocation): { Bucket: string; Key: string } {
  return { Bucket: location.bucket, Key: location.objectKey };
}

/** 同时匹配 S3 异常名称和 HTTP 状态，只将存储端确认缺失的资源判为不存在。 */
function isMissingResource(error: unknown, names: readonly string[]): boolean {
  if (!(error instanceof Error) || !names.includes(error.name) || !("$metadata" in error)) return false;
  const metadata = error.$metadata;
  return typeof metadata === "object" && metadata !== null &&
    "httpStatusCode" in metadata && metadata.httpStatusCode === 404;
}

/**
 * 为新任务分配独立对象，避免取消、重传和相同内容的并发任务相互覆盖。
 * @param ownerId 已认证的文件拥有者。
 * @returns 私有桶名和不含文件名的唯一对象键。
 */
export function createObjectLocation(ownerId: string): ObjectLocation {
  const ownerKey = createHash("sha256").update(ownerId).digest("hex");
  return { bucket: env.S3_BUCKET, objectKey: `files/${ownerKey}/${randomUUID()}` };
}

/**
 * 开始私有对象的原生分片上传，完成权限保留给服务端。
 * @param location 任务独占的对象定位。
 * @param contentType 对象的默认媒体类型。
 * @returns RustFS 分配的分片会话标识。
 */
export async function createMultipart(
  location: ObjectLocation,
  contentType: string,
): Promise<string> {
  const result = await storageClient.send(new CreateMultipartUploadCommand({
    ...objectInput(location),
    ContentType: contentType,
    CacheControl: "private, no-store",
  }));
  if (!result.UploadId) throw new Error("S3 未返回分片上传标识");
  return result.UploadId;
}

/**
 * 只授权浏览器写入一个分片，长度由浏览器按 Blob 实际大小发送。
 * @param location 当前上传任务的对象定位。
 * @param uploadId 存储端上传标识。
 * @param partNumber 已校验的 S3 分片编号，从 1 开始。
 * @param contentLength 此分片应有的字节数。
 * @returns 使用浏览器可达地址签发的短期 PUT URL。
 */
export function signUploadPart(
  location: ObjectLocation,
  uploadId: string,
  partNumber: number,
  contentLength: number,
): Promise<string> {
  const command = new UploadPartCommand({
    ...objectInput(location),
    UploadId: uploadId,
    PartNumber: partNumber,
    ContentLength: contentLength,
  });
  return getSignedUrl(signingClient, command, {
    expiresIn: env.FILE_S3_SIGN_TTL_SECONDS,
    signableHeaders: new Set(["content-length"]),
  });
}

/**
 * 读取所有页的真实分片，并保留存储端 ETag 的引号以供完成时原样提交。
 * @param location 上传任务对象定位。
 * @param uploadId 存储端上传标识。
 * @returns 按分片编号升序排列的已存储分片。
 */
export async function listUploadedParts(
  location: ObjectLocation,
  uploadId: string,
): Promise<StoredPart[]> {
  const parts: StoredPart[] = [];
  let marker: ListPartsCommandInput["PartNumberMarker"];
  for (;;) {
    const page = await storageClient.send(new ListPartsCommand({
      ...objectInput(location),
      UploadId: uploadId,
      PartNumberMarker: marker,
    }));
    for (const part of page.Parts ?? []) {
      if (part.PartNumber === undefined || !part.ETag || part.Size === undefined) {
        throw new Error("S3 返回的分片信息不完整");
      }
      parts.push({ partNumber: part.PartNumber, etag: part.ETag, size: part.Size });
    }
    if (!page.IsTruncated) break;
    const next = page.NextPartNumberMarker;
    if (!next || !(Number(next) > Number(marker ?? 0))) {
      throw new Error("S3 分片分页标记未前进");
    }
    marker = next;
  }
  return parts.sort((left, right) => left.partNumber - right.partNumber);
}

/**
 * 以刚核实过编号、大小和 ETag 的清单完成上传，存储端会拒绝过时的分片版本。
 * @param location 上传任务对象定位。
 * @param uploadId 存储端上传标识。
 * @param parts 业务层核实完整性后的升序分片。
 * @returns 完成成功后返回，无数据体。
 */
export async function completeMultipart(
  location: ObjectLocation,
  uploadId: string,
  parts: StoredPart[],
): Promise<void> {
  await storageClient.send(new CompleteMultipartUploadCommand({
    ...objectInput(location),
    UploadId: uploadId,
    MultipartUpload: {
      Parts: parts.map((part) => ({ PartNumber: part.partNumber, ETag: part.etag })),
    },
  }));
}

/**
 * 检查指定上传会话是否已被终止或完成。传输、凭证或桶错误仍交由调用方处理。
 * @param error S3 操作抛出的异常。
 * @returns 存储端明确返回 NoSuchUpload 时为真。
 */
export function isMissingMultipart(error: unknown): boolean {
  return isMissingResource(error, ["NoSuchUpload"]);
}

/**
 * 终止取消或过期任务的分片会话，重复终止视为完成清理。
 * @param location 上传任务对象定位。
 * @param uploadId 存储端上传标识。
 * @returns 终止成功后返回，无数据体。
 */
export async function abortMultipart(
  location: ObjectLocation,
  uploadId: string,
): Promise<void> {
  try {
    await storageClient.send(new AbortMultipartUploadCommand({
      ...objectInput(location),
      UploadId: uploadId,
    }));
  } catch (error) {
    if (!isMissingMultipart(error)) throw error;
  }
}

/**
 * 核实已发布对象是否存在及其实际大小，用于完成超时恢复和授权读取。
 * @param location 文件或上传任务的对象定位。
 * @returns 对象大小与存储端 ETag；对象不存在时返回 null。
 */
export async function headObject(
  location: ObjectLocation,
): Promise<{ size: number; etag?: string } | null> {
  try {
    const head = await storageClient.send(new HeadObjectCommand(objectInput(location)));
    if (head.ContentLength === undefined) throw new Error("S3 未返回对象实际大小");
    return { size: head.ContentLength, etag: head.ETag };
  } catch (error) {
    if (isMissingResource(error, ["NotFound", "NoSuchKey"])) return null;
    throw error;
  }
}

/**
 * 删除业务层已确认无引用的私有对象。
 * @param location 清理队列保存的对象定位。
 * @returns 删除成功后返回，无数据体。
 */
export async function deleteObject(location: ObjectLocation): Promise<void> {
  await storageClient.send(new DeleteObjectCommand(objectInput(location)));
}

/**
 * 签发按请求方法、文件名和媒体类型限定的短期读取地址。
 * @param location 已授权文件的对象定位。
 * @param options 请求方法、响应头和可选的剩余授权时长。
 * @returns 私有对象的浏览器直读 URL。
 */
export function signGetObject(
  location: ObjectLocation,
  options: SignedReadOptions,
): Promise<string> {
  const input = {
    ...objectInput(location),
    ResponseContentType: options.contentType,
    ResponseContentDisposition: options.contentDisposition,
    ResponseCacheControl: "private, no-store",
  };
  const maxTtl = env.FILE_S3_SIGN_TTL_SECONDS;
  const expiresIn = Math.min(options.expiresIn ?? maxTtl, maxTtl);
  if (!Number.isInteger(expiresIn) || expiresIn < 1) throw new Error("读取授权已过期");
  const signature = { expiresIn, signingDate: options.signingDate };
  if (options.method === "HEAD") {
    return getSignedUrl(signingClient, new HeadObjectCommand(input), signature);
  }
  return getSignedUrl(signingClient, new GetObjectCommand(input), signature);
}
