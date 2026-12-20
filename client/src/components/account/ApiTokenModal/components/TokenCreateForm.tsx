import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Plus } from "lucide-react";
import { EXPIRY_OPTIONS, type ApiTokenManager } from "../hooks/useApiTokenManager";
import { TOKEN_PURPOSES } from "../model";
import { TokenPurposeOptions } from "./TokenPurposeOptions";
import { TokenRootPicker } from "./TokenRootPicker";

/**
 * 用用途卡片说明真实权限，常驻标签保证输入后仍可辨认字段。
 * @param props 创建状态、当前配置及变更回调。
 * @returns 密钥创建表单。
 */
export function TokenCreateForm({ manager }: { manager: ApiTokenManager }): ReactElement {
  const { creating, expiresIn, purpose, tokenName } = manager;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (manager.canCreate) void manager.createToken();
      }}
      className="space-y-4 rounded-panel border border-border-row bg-bg-panel p-4"
    >
      <h2 className="text-sm font-semibold">创建密钥</h2>
      <div>
        <span id="token-purpose-label" className="mb-2 block text-xs text-text-muted">
          选择用途
        </span>
        <TokenPurposeOptions
          labelledBy="token-purpose-label"
          disabled={creating}
          purpose={purpose}
          onChange={manager.setPurpose}
        />
      </div>
      {purpose === "published-notes" && (
        <TokenRootPicker root={manager.root} disabled={creating} />
      )}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
        <label className="space-y-2 text-xs text-text-muted">
          <span className="block">密钥名称</span>
          <Input
            className="h-9 w-full pl-3"
            maxLength={32}
            disabled={creating}
            autoComplete="off"
            onKeyDown={(event) => {
              const { isComposing, keyCode } = event.nativeEvent;
              if (event.key === "Enter" && (isComposing || keyCode === 229)) event.preventDefault();
            }}
            onChange={(event) => manager.setTokenName(event.target.value)}
            placeholder={TOKEN_PURPOSES[purpose].placeholder}
            value={tokenName}
          />
        </label>
        <div className="space-y-2 text-xs text-text-muted">
          <span id="token-expiry-label" className="block">
            有效期
          </span>
          <Select
            aria-labelledby="token-expiry-label"
            className="h-9 w-full"
            disabled={creating}
            onValueChange={(value) => manager.setExpiresIn(Number(value))}
            options={EXPIRY_OPTIONS.map((option) => ({ ...option, value: String(option.value) }))}
            value={String(expiresIn)}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-5 text-text-muted">完整密钥仅在创建后显示一次。</p>
        <Button
          size="lg"
          icon={<Plus />}
          disabled={!manager.canCreate}
          loading={creating}
          type="submit"
          variant="primary"
        >
          创建密钥
        </Button>
      </div>
    </form>
  );
}
