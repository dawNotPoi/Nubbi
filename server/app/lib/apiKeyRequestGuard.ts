import { APIError, createAuthMiddleware } from "better-auth/api";

/** 外部请求禁止直接指定归属字段的 API Key 端点 */
const API_KEY_WRITE_PATHS = new Set([
  "/api-key/create",
  "/api-key/update",
]);

/** 安全地检查对象是否拥有指定自有属性 */
const hasOwnField = (value: unknown, field: string): boolean =>
  typeof value === "object" &&
  value !== null &&
  Object.prototype.hasOwnProperty.call(value, field);

/** 仅允许使用项目注册的默认 API Key 配置 */
const isNonDefaultConfig = (body: unknown): boolean => {
  if (!hasOwnField(body, "configId")) return false;
  return (body as { configId?: unknown }).configId !== "default";
};

/**
 * 受限用途只允许由固定签发路由设置，普通 SDK 创建仍可携带无关的业务备注。
 * @param body Better Auth 收到的创建参数。
 * @returns 是否在元数据中声明了保留用途或权限。
 */
function hasPolicyMetadata(body: unknown): boolean {
  if (!body || typeof body !== "object" || !("metadata" in body)) return false;
  const metadata = body.metadata;
  if (!metadata || typeof metadata !== "object") return false;
  return "permissions" in metadata || "rootNoteId" in metadata ||
    ("kind" in metadata && (
      metadata.kind === "blog" || metadata.kind === "published-notes" || metadata.kind === "mcp"
    ));
}

/**
 * 拒绝外部调用者覆盖密钥归属、签发用途或权限策略。
 * @param input 请求正文、外部来源标志和 Better Auth 的接口路径。
 * @returns 需要在插件写入前中止请求时返回 true。
 */
export const shouldRejectExternalApiKeyServerFields = ({
  body,
  external,
  path,
}: {
  body: unknown;
  external: boolean;
  path: string;
}): boolean => {
  if (!external || !API_KEY_WRITE_PATHS.has(path)) return false;
  if (path === "/api-key/update" && hasOwnField(body, "metadata")) return true;
  const reservedFields = ["userId", "referenceId", "organizationId", "permissions", "rootNoteId"];
  return reservedFields.some((field) => hasOwnField(body, field)) ||
    hasPolicyMetadata(body) || isNonDefaultConfig(body);
};

/** Better Auth 中间件：拦截外部请求对 API Key 服务端字段的写入 */
export const guardExternalApiKeyServerFields = createAuthMiddleware(
  async (context) => {
    if (shouldRejectExternalApiKeyServerFields({
      body: context.body,
      external: Boolean(context.request),
      path: context.path,
    })) {
      throw new APIError("BAD_REQUEST", {
        message: "API key ownership and policy fields are server-only",
      });
    }
  },
);
