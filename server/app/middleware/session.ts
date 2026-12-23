import {
  hasMcpPermissionFingerprint,
  MCP_NOTE_ACTIONS,
  MCP_POLICY_VERSION,
  type McpNoteAction,
} from "@/lib/mcpPolicy";
import type { NoteAction } from "@/lib/notePolicy";
import { isGeneralApiKey, isPublicationKey, publicationRoot } from "@/services/auth/api-key-policy";
import type {
  NextFunction,
  Request,
  RequestHandler,
  Response,
} from "express";
import { trackAuthenticatedMutation } from "./account-mutation";
import {
  attachAuthContext,
  authenticateBySession,
  authenticateWithApiKey,
  getApiKeyContext,
  sendAuthenticationError,
  unauthorized,
} from "./authentication";
import type { RequestAuthContext } from "@/services/auth/types";

/** 返回 403 禁止访问的标准响应 */
const forbidden = (res: Response, message = "Permission denied") =>
  res.status(403).json({ code: 0, message, data: null });

/** 判断认证上下文是否为 MCP Agent 的 API Key */
const isMcpPolicyContext = (context: RequestAuthContext): boolean =>
  context.method === "apiKey" &&
  (context.apiKey?.metadata?.kind === "mcp" ||
    hasMcpPermissionFingerprint(context.apiKey?.permissions));

/**
 * 目录只读密钥不能访问普通业务，其他密钥也不能读取开放接口。
 * @param context 已认证的请求身份。
 * @param resource 路由要求的资源。
 * @param action 路由要求的操作。
 * @returns 密钥是否具备所需权限。
 */
const hasScope = (
  context: RequestAuthContext,
  resource: string,
  action: string,
): boolean => {
  if (context.method !== "apiKey") return true;
  if (!context.apiKey) return false;
  const { permissions, metadata } = context.apiKey;
  if (resource === "publishedNotes") {
    return action === "read" && publicationRoot(metadata, permissions) !== null;
  }
  if (isPublicationKey(metadata, permissions)) return false;
  const isMcp = isMcpPolicyContext(context);
  if (
    isMcp &&
    (resource !== "note" ||
      !MCP_NOTE_ACTIONS.includes(action as (typeof MCP_NOTE_ACTIONS)[number]))
  ) {
    return false;
  }
  if (permissions === null) return !isMcp;
  return Boolean(permissions?.[resource]?.includes(action));
};

/** API Key 授权选项 */
type AuthorizationOptions = {
  apiKeyOnly?: boolean;
  mcpOnly?: boolean;
  rejectMcp?: boolean;
};

/** 基于 API Key 的授权中间件：认证 + 权限校验 + 账号变更互斥登记 */
const authorize =
  (
    resource?: string,
    action?: string,
    options: AuthorizationOptions = {},
  ): RequestHandler =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 开放接口缺少密钥时直接拒绝，不触发会话解析。
      if (options.apiKeyOnly && !req.get("x-api-key")) return void unauthorized(res);
      const context = await authenticateWithApiKey(req);
      if (!context || (options.apiKeyOnly && context.method !== "apiKey")) {
        return void unauthorized(res);
      }

      if (options.mcpOnly) {
        if (context.method !== "apiKey") return void unauthorized(res);
        if (
          context.apiKey?.metadata?.kind !== "mcp" ||
          context.apiKey.metadata.policyVersion !== MCP_POLICY_VERSION
        ) {
          return void forbidden(res, "An MCP Agent API key is required");
        }
      }

      if (options.rejectMcp && isMcpPolicyContext(context)) {
        return void forbidden(
          res,
          "MCP Agent keys must use /mcp-api endpoints",
        );
      }

      const isScopedKey = context.method === "apiKey" && !isGeneralApiKey(context.apiKey);
      if (
        (isScopedKey || options.apiKeyOnly) &&
        (!resource || !action || !hasScope(context, resource, action))
      ) {
        return void forbidden(res);
      }

      attachAuthContext(req, context);
      trackAuthenticatedMutation(req, res, context.user.id);
      next();
    } catch (error) {
      sendAuthenticationError(res, error, next);
    }
  };

/** 基于会话（Cookie）的认证中间件 */
async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await authenticateBySession(req, res, next);
}

/** 认证中间件：优先走 API Key，否则回退会话认证 */
export async function requireAuthWithApiKey(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  await authorize()(req, res, next);
}

/**
 * 拒绝受限密钥访问文件、会议等普通业务接口。
 * @param req 当前业务请求。
 * @param res 认证失败时直接返回错误。
 * @param next 成功后由下游复用认证上下文。
 * @returns 无返回值。
 */
export async function rejectScopedApiKeys(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const headerValue = req.headers["x-api-key"];
  const key = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (!key) return void next();

  try {
    const context = await getApiKeyContext(key);
    if (!context) return void unauthorized(res);
    if (!isGeneralApiKey(context.apiKey)) {
      return void forbidden(res);
    }
    attachAuthContext(req, context);
    next();
  } catch (error) {
    sendAuthenticationError(res, error, next);
  }
}

/** 开放接口只接受绑定目录的只读密钥，通用密钥也需经过用途校验。 */
export const requirePublishedNotesKey: RequestHandler = authorize("publishedNotes", "read", { apiKeyOnly: true });

/**
 * @param action 笔记路由要求的操作。
 * @returns 拒绝目录只读与 MCP 密钥的笔记授权中间件。
 */
export const requireNotePermission = (action: NoteAction): RequestHandler =>
  authorize("note", action, { rejectMcp: true });

/** MCP Agent 对笔记操作的授权中间件（仅接受 MCP API Key） */
export const requireMcpNotePermission = (
  action: McpNoteAction,
): RequestHandler =>
  authorize("note", action, { mcpOnly: true });

export default requireAuth;
