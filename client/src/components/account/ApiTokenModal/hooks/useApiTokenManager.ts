import { isCurrentSession } from "@/lib/auth/auth-navigation";
import { getApiKeyDirectory, createApiKey, deleteApiKey } from "@/api/apiKey";
import { authClient } from "@/lib/auth/auth-client";
import { toast as messageApi } from "@/components/ui/toast";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiKeyPurpose, ApiKeySummary } from "@shared/contracts/apiKey";
import { useTokenRoot, type TokenRootSelection } from "./useTokenRoot";

type TokenReceipt = { key: string; name: string; rootNoteId?: string };

/** 令牌创建表单允许的有效期选项。 */
export const EXPIRY_OPTIONS = [
  { label: "30 天", value: 30 * 24 * 60 * 60 },
  { label: "90 天", value: 90 * 24 * 60 * 60 },
  { label: "1 年", value: 365 * 24 * 60 * 60 },
  { label: "永久", value: 0 },
];

/**
 * 管理 Token 列表和创建后只展示一次的完整密钥。
 * @param ownerId 持有本次弹窗和笔记缓存的账号。
 * @returns 创建、删除、复制动作及表单状态。
 */
export function useApiTokenManager(ownerId: string): ApiTokenManager {
  const [tokens, setTokens] = useState<ApiKeySummary[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [tokenName, setTokenName] = useState("");
  const [expiresIn, setExpiresIn] = useState(0);
  const [purpose, setPurposeValue] = useState<ApiKeyPurpose>("mcp");
  const [receipt, setReceipt] = useState<TokenReceipt | null>(null);
  const requiresRoot = purpose === "published-notes";
  const root = useTokenRoot(ownerId, requiresRoot && !receipt);
  const rootNoteId = root.selected?.id;
  const canCreate = !creating && !receipt && !!tokenName.trim() && (!requiresRoot || !!rootNoteId);
  const createdKey = receipt?.key ?? null;
  const latestListRequest = useRef<symbol | null>(null);
  const createPending = useRef(false);

  /** 加载结果只写回发起请求的账号，旧账号不再弹出全局提示。 */
  const fetchTokens = useCallback(async (): Promise<void> => {
    const authSession = authClient.$store.atoms.session.get().data;
    if (!authSession) return;
    const version = Symbol();
    latestListRequest.current = version;
    /** 后发的列表刷新优先，避免旧响应覆盖创建或删除后的目录。 */
    const canApply = (): boolean =>
      version === latestListRequest.current && isCurrentSession(authSession);
    await getApiKeyDirectory()
      .then((entries) => {
        if (!canApply()) return;
        setTokens(entries);
        setListError(null);
      })
      .catch(() => {
        if (canApply()) setListError("无法加载密钥，请稍后重试。");
      })
      .finally(() => {
        if (canApply()) setListLoading(false);
      });
  }, []);

  const loadTokens = useCallback(() => {
    setListLoading(true);
    return fetchTokens();
  }, [fetchTokens]);

  /** 变更用途后必须重新选择目录，避免沿用用户看不到的旧授权。 */
  function setPurpose(next: ApiKeyPurpose): void {
    setPurposeValue(next);
    root.select(undefined);
  }

  /** 取消或完成创建时清理草稿和一次性明文。 */
  function resetCreation(): void {
    setTokenName("");
    setExpiresIn(0);
    setPurpose("mcp");
    setReceipt(null);
  }

  useEffect(() => {
    void fetchTokens();
    return () => {
      latestListRequest.current = null;
    };
  }, [fetchTokens]);

  /** 使用所选用途创建 Token，保留完整密钥直至关闭弹窗。 */
  const createToken = async (): Promise<void> => {
    if (createPending.current || receipt) return;
    const authSession = authClient.$store.atoms.session.get().data;
    if (!authSession) return;
    const name = tokenName.trim();
    if (!name || name.length > 32) {
      messageApi.error(!name ? "请输入 Token 名称" : "Token 名称最长 32 个字符");
      return;
    }
    if (requiresRoot && !rootNoteId) {
      messageApi.error("请选择授权目录");
      return;
    }

    createPending.current = true;
    setCreating(true);
    try {
      const body = { name, ...(expiresIn > 0 ? { expiresIn } : {}), rootNoteId };
      const key = await createApiKey(purpose, body);
      if (!isCurrentSession(authSession)) return;
      if (!key) {
        messageApi.error("未收到完整密钥，请刷新目录核对创建结果");
        void loadTokens();
        return;
      }
      setReceipt({ key, name, rootNoteId });
      setTokenName("");
      messageApi.success("Token 创建成功");
      void loadTokens();
    } catch (error) {
      if (isCurrentSession(authSession))
        messageApi.error(error instanceof Error ? error.message : "Token 创建失败");
    } finally {
      createPending.current = false;
      setCreating(false);
    }
  };

  /** 删除失败继续抛出，由确认框保留现场供用户重试。 */
  const deleteToken = async (token: ApiKeySummary): Promise<void> => {
    const authSession = authClient.$store.atoms.session.get().data;
    if (!authSession) return;
    setDeletingId(token.id);
    try {
      await deleteApiKey(token.id);
      if (!isCurrentSession(authSession)) return;
      messageApi.success("Token 已删除");
      await loadTokens();
    } catch (error) {
      if (isCurrentSession(authSession))
        messageApi.error(error instanceof Error ? error.message : "Token 删除失败");
      throw error;
    } finally {
      setDeletingId(null);
    }
  };

  /** 复制当前弹窗中的完整密钥，不使用截断后的列表文本。 */
  const copyCreatedKey = async (): Promise<void> => {
    if (!createdKey) return;
    try {
      await navigator.clipboard.writeText(createdKey);
      messageApi.success("已复制到剪贴板");
    } catch {
      messageApi.error("复制失败，请手动选中复制");
    }
  };

  return {
    canCreate,
    copyCreatedKey,
    createToken,
    createdKey,
    createdName: receipt?.name,
    createdRootNoteId: receipt?.rootNoteId,
    creating,
    resetCreation,
    deleteToken,
    deletingId,
    expiresIn,
    listLoading,
    listError,
    loadTokens,
    purpose,
    root,
    setExpiresIn,
    setPurpose,
    setTokenName,
    tokenName,
    tokens,
  };
}

/** 桌面与手机共用的凭证操作和表单状态。 */
export interface ApiTokenManager {
  tokens: ApiKeySummary[];
  listLoading: boolean;
  listError: string | null;
  loadTokens: () => Promise<void>;
  deletingId: string | null;
  deleteToken: (token: ApiKeySummary) => Promise<void>;
  purpose: ApiKeyPurpose;
  root: TokenRootSelection;
  setPurpose: (purpose: ApiKeyPurpose) => void;
  tokenName: string;
  setTokenName: (name: string) => void;
  expiresIn: number;
  setExpiresIn: (seconds: number) => void;
  creating: boolean;
  canCreate: boolean;
  createToken: () => Promise<void>;
  createdKey: string | null;
  createdName?: string;
  createdRootNoteId?: string;
  copyCreatedKey: () => Promise<void>;
  resetCreation: () => void;
}
