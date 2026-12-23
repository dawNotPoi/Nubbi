import { TokenCreateForm } from "./components/TokenCreateForm";
import { TokenList } from "./components/TokenList";
import { TokenRootId } from "./components/TokenRootId";
import { DesktopTokenManager } from "./components/DesktopTokenManager";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useApiTokenManager } from "./hooks/useApiTokenManager";
import type { ApiKeySummary } from "@shared/contracts/apiKey";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { useConfirmation } from "@/hooks/useConfirmation";
import { Copy } from "lucide-react";
import { type ReactElement } from "react";
import { authClient } from "@/lib/auth/auth-client";
import { TOKEN_PURPOSES } from "./model";
import "./style.css";

type ApiTokenModalProps = {
  open: boolean;
  onClose: () => void;
};

/**
 * 展示真实权限和仅创建后可见的 Token 密钥。
 * @param props 弹窗开关与关闭回调。
 * @returns Token 管理弹窗。
 */
export default function ApiTokenModal({ open, onClose }: ApiTokenModalProps): ReactElement {
  const { data: session } = authClient.useSession();
  return (
    <>
      {open && session?.user && (
        <TokenSession key={session.user.id} ownerId={session.user.id} onClose={onClose} />
      )}
    </>
  );
}

/** 关闭或切换账号时卸载该会话持有的列表、草稿与一次性凭证。 */
function TokenSession({ onClose, ownerId }: { onClose: () => void; ownerId: string }): ReactElement {
  const manager = useApiTokenManager(ownerId);
  const mobile = useIsMobile();
  const confirm = useConfirmation();

  /** 删除前说明外部调用会失效，失败时保留确认框。 */
  const confirmDelete = (token: ApiKeySummary): void => {
    confirm({
      title: "确认删除该 Token？",
      content: `删除后使用「${token.name || "未命名"}」的外部调用会立即失效。`,
      okText: "删除",
      cancelText: "取消",
      danger: true,
      onOk: () => manager.deleteToken(token),
    });
  };

  if (!mobile)
    return <DesktopTokenManager manager={manager} onClose={onClose} onDelete={confirmDelete} />;

  return (
    <Modal
      footer={null}
      onCancel={onClose}
      open
      confirmLoading={manager.creating || manager.deletingId !== null}
      title="密钥管理"
      fixedHeader
      className="home-workspace md:p-6"
      width={760}
    >
      <div className="space-y-6">
        {manager.createdKey ? (
          <Alert title="完整密钥仅显示一次，请复制保存" tone="success">
            <div className="space-y-2">
              <p className="break-words [overflow-wrap:anywhere]">
                {TOKEN_PURPOSES[manager.purpose].label} · {manager.createdName}
              </p>
              {manager.purpose === "published-notes" && (
                <p>{TOKEN_PURPOSES[manager.purpose].description}</p>
              )}
              <div className="flex min-w-0 items-center gap-2">
                <code className="min-w-0 flex-1 select-all break-all rounded-compact bg-bg-selected px-2 py-1 font-mono text-xs">
                  {manager.createdKey}
                </code>
                <Button
                  autoFocus
                  icon={<Copy />}
                  onClick={() => void manager.copyCreatedKey()}
                  size="sm"
                >
                  复制密钥
                </Button>
              </div>
              {manager.purpose === "published-notes" && (
                <TokenRootId id={manager.createdRootNoteId} />
              )}
              <Button variant="primary" className="w-full" onClick={manager.resetCreation}>
                完成
              </Button>
            </div>
          </Alert>
        ) : (
          <TokenCreateForm manager={manager} />
        )}

        <TokenList
          error={manager.listError}
          onRetry={() => void manager.loadTokens()}
          deletingId={manager.deletingId}
          loading={manager.listLoading}
          onDelete={confirmDelete}
          tokens={manager.tokens}
        />
      </div>
    </Modal>
  );
}
