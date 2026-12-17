import type { ApiResponse } from "@shared/contracts/response";
import { authorizedFetch } from "@/lib/auth/authorized-fetch";

/** 保留 HTTP 状态与业务错误码的请求错误。 */
export class ApiRequestError extends Error {
  status: number;
  errorCode?: string;

  /**
   * 创建可分类的 API 错误。
   * @param message 用户可读错误消息。
   * @param status HTTP 状态码。
   * @param errorCode 可选业务错误码。
   */
  constructor(message: string, status: number, errorCode?: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.errorCode = errorCode;
  }
}

/**
 * 只核对通用响应结构。业务字段仍由各接口的契约描述，允许成功数据为 null。
 * @param value 请求返回的未知 JSON。
 * @returns 是否包含可识别的业务状态和对应数据。
 */
function isApiResponse(value: unknown): value is ApiResponse<unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    !("code" in value) ||
    !("message" in value) ||
    typeof value.message !== "string"
  )
    return false;
  if (value.code === 1) return "data" in value;
  return value.code === 0 && (!("errorCode" in value) || typeof value.errorCode === "string");
}

/**
 * 统一处理 HTTP 失败与业务失败，成功时只向调用方返回业务数据。
 * @param response 服务端原始响应。
 * @returns 通过通用响应检查的业务数据。
 */
async function readApiData<T>(response: Response): Promise<T> {
  const payload: unknown = await response.json().catch(() => null);
  if (!isApiResponse(payload)) {
    const message = response.ok ? "服务端返回了无效响应" : `请求失败 (${response.status})`;
    throw new ApiRequestError(message, response.status);
  }
  if (!response.ok || payload.code === 0) {
    throw new ApiRequestError(
      payload.message.trim() || `请求失败 (${response.status})`,
      response.status,
      payload.code === 0 ? payload.errorCode : undefined,
    );
  }
  // 统一响应只能证明 data 存在，具体字段类型来自业务接口的声明。
  return payload.data as T;
}

/**
 * 发送业务 JSON 请求，由授权层负责凭证和会话变化。
 * @param url API 地址。
 * @param body 需要序列化的业务字段。
 * @param method 请求方法，默认提交数据。
 * @param init 可选的请求头、取消信号与缓存策略。
 * @returns 服务端成功返回的业务数据。
 */
export default function request<T>(
  url: string,
  body?: unknown,
  method = "post",
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (body !== undefined && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  return requestRaw<T>(url, body === undefined ? undefined : JSON.stringify(body), method, {
    ...init,
    headers,
  });
}

/**
 * 发送已编码的请求体，上传表单时让浏览器生成正确的内容边界。
 * @param url API 地址。
 * @param body 可重放的原始请求体。
 * @param method 请求方法。
 * @param init 额外的请求配置。
 * @returns 成功响应中的业务数据。
 */
export async function requestRaw<T>(
  url: string,
  body?: BodyInit | null,
  method = "post",
  init: RequestInit = {},
): Promise<T> {
  const response = await authorizedFetch(url, { ...init, method, body: body ?? undefined });
  return readApiData<T>(response);
}

/**
 * 将查询参数拼入 URL，跳过空值并保留数组内的重复键。
 * @param url API 地址。
 * @param params 需要编码的查询条件。
 * @param options 缓存策略、取消信号等配置。
 * @returns 查询成功后的业务数据。
 */
export function getJson<T>(
  url: string,
  params?: Record<string, unknown>,
  options: RequestInit = {},
): Promise<T> {
  const searchParams = new URLSearchParams();

  Object.entries(params || {}).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (item !== undefined && item !== null) {
          searchParams.append(key, String(item));
        }
      });
      return;
    }

    if (value !== undefined && value !== null) {
      searchParams.append(key, String(value));
    }
  });

  const query = searchParams.toString();
  const requestUrl = query ? `${url}?${query}` : url;

  return requestRaw<T>(requestUrl, undefined, "GET", options);
}
