import { apiKeyClient } from "@better-auth/api-key/client";
import { createAuthClient } from "better-auth/react";
import { jwtClient } from "better-auth/client/plugins";
import { getAuthBaseUrl } from "@/utils/env";

/** 原生客户端持有唯一会话数据；JWT 仅作为业务请求凭据。 */
export const authClient = createAuthClient({
  baseURL: getAuthBaseUrl(),
  plugins: [apiKeyClient(), jwtClient()],
  fetchOptions: {
    credentials: "include",
    timeout: 10_000,
    retry: 0,
  },
});

/** Better Auth 原生会话类型，业务只引用 SDK 数据，不另建账号作用域。 */
export type AuthSession = typeof authClient.$Infer.Session;
