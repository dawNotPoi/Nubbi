import { Copy } from "lucide-react";
import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

/**
 * 授权目录标识用于调用方核对范围，缺失时旧密钥不得继续使用。
 * @param props 服务端记录或本次签发所绑定的目录标识。
 * @returns 可复制的目录 ID 或旧密钥失效提示。
 */
export function TokenRootId({ id }: { id?: string }): ReactElement {
  /** 复制失败时保留可选中的完整目录标识。 */
  async function copyId(): Promise<void> {
    if (!id) return;
    try {
      await navigator.clipboard.writeText(id);
      toast.success("已复制目录 ID");
    } catch {
      toast.error("复制失败，请手动选中目录 ID");
    }
  }

  if (!id) {
    return (
      <div className="mt-2 text-sm text-[var(--danger-text)]">
        密钥已失效，请选择授权目录后重新创建。
      </div>
    );
  }

  return (
    <div className="mt-2 flex min-w-0 items-center gap-2 text-xs">
      <span className="shrink-0">目录 ID</span>
      <code className="min-w-0 select-all break-all font-mono" tabIndex={0}>
        {id}
      </code>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="复制目录 ID"
        title="复制目录 ID"
        onClick={() => void copyId()}
      >
        <Copy aria-hidden="true" />
      </Button>
    </div>
  );
}
