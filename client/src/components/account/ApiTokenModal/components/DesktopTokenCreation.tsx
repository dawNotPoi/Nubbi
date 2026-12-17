import { useEffect, useId, useRef, type ReactElement } from "react";
import dayjs from "dayjs";
import { Bot, Copy, Globe2, KeyRound, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EXPIRY_OPTIONS, type ApiTokenManager } from "../hooks/useApiTokenManager";

const NAME_LIMIT = 32;
const EXPIRIES = EXPIRY_OPTIONS.map(({ value, label }) => ({ value: String(value), label }));

interface CreationProps {
  manager: ApiTokenManager;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * 在目录之上编辑新密钥，并在同一窗口中交付只显示一次的结果。
 * @param props 共享的凭证控制器、可见状态与切换回调。
 * @returns 新建入口和受控弹窗。
 */
export function DesktopTokenCreation({ manager, open, onOpenChange }: CreationProps): ReactElement {
  const id = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const receiptHeading = useRef<HTMLHeadingElement>(null);
  const { tokenName, purpose, expiresIn, createdKey, creating } = manager;
  const nearLimit = tokenName.length >= NAME_LIMIT - 4;

  useEffect(() => {
    if (open && createdKey) receiptHeading.current?.focus();
  }, [open, createdKey]);

  /** 让取消、完成和 Escape 经过同一清理路径。 */
  function changeOpen(next: boolean): void {
    if (creating) return;
    if (!next) manager.resetCreation();
    onOpenChange(next);
  }

  return (
    <Modal
      open={open}
      onOpenChange={changeOpen}
      title={createdKey ? "保存密钥" : "新建密钥"}
      trigger={
        <Button icon={<Plus />} variant="primary" className="token-new">
          新建密钥
        </Button>
      }
      width={552}
      fixedHeader
      nestedBackdrop
      maskClosable={false}
      confirmLoading={creating}
      initialFocus={nameInput}
      className="home-workspace token-create-dialog"
      bodyClassName="token-create-body"
      zIndexBase={1020}
      footer={
        <div className="token-create-actions">
          {createdKey ? (
            <Button variant="primary" size="lg" onClick={() => changeOpen(false)}>
              完成
            </Button>
          ) : (
            <>
              <p>
                <KeyRound aria-hidden="true" />
                完整密钥仅在创建后显示一次
              </p>
              <Button
                variant="ghost"
                size="lg"
                disabled={creating}
                onClick={() => changeOpen(false)}
              >
                取消
              </Button>
              <Button
                variant="primary"
                size="lg"
                type="submit"
                form={id}
                loading={creating}
                disabled={!tokenName.trim() || creating}
              >
                创建密钥
              </Button>
            </>
          )}
        </div>
      }
    >
      {createdKey ? (
        <section className="token-receipt">
          <h3 ref={receiptHeading} tabIndex={-1}>
            已创建「{manager.createdName}」
          </h3>
          <p>完整密钥仅在这里显示一次，请复制保存。</p>
          <div>
            <code tabIndex={0}>{createdKey}</code>
            <Button icon={<Copy />} variant="outline" onClick={() => void manager.copyCreatedKey()}>
              复制密钥
            </Button>
          </div>
        </section>
      ) : (
        <form
          id={id}
          className="token-create-fields"
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
            )
              event.preventDefault();
          }}
          onSubmit={(event) => {
            event.preventDefault();
            if (!creating && tokenName.trim()) void manager.createToken();
          }}
        >
          <div className="token-create-row">
            <label htmlFor={id + "-name"}>密钥名称</label>
            <div className="token-name-field">
              <Input
                ref={nameInput}
                id={id + "-name"}
                aria-describedby={id + "-limit"}
                value={tokenName}
                className={nearLimit ? "pr-14" : undefined}
                maxLength={NAME_LIMIT}
                disabled={creating}
                autoComplete="off"
                required
                placeholder={purpose === "mcp" ? "例如：本地 Claude" : "例如：博客发布工具"}
                onChange={(e) => manager.setTokenName(e.target.value)}
              />
              <span id={id + "-limit"} hidden>
                最多输入 {NAME_LIMIT} 个字符
              </span>
              {nearLimit && (
                <small aria-hidden="true">
                  {tokenName.length}/{NAME_LIMIT}
                </small>
              )}
            </div>
          </div>
          <div className="token-create-row">
            <span id={id + "-purpose"}>用途</span>
            <fieldset
              aria-labelledby={id + "-purpose"}
              disabled={creating}
              className="token-purpose-options"
            >
              {(
                [
                  {
                    value: "mcp",
                    Icon: Bot,
                    label: "MCP Agent",
                    description: "读取笔记，并管理 Agent 创建的笔记。",
                  },
                  {
                    value: "general",
                    Icon: Globe2,
                    label: "通用 API",
                    description: "用于外部程序集成，拥有完整账号权限。",
                  },
                ] as const
              ).map(({ value, Icon, label, description }) => (
                <label key={value}>
                  <span>
                    <Icon aria-hidden="true" />
                    <strong id={id + value}>{label}</strong>
                    <small id={id + value + "-scope"}>{description}</small>
                  </span>
                  <input
                    type="radio"
                    name={id + "-kind"}
                    value={value}
                    checked={purpose === value}
                    aria-labelledby={id + value}
                    aria-describedby={id + value + "-scope"}
                    onChange={() => manager.setPurpose(value)}
                  />
                </label>
              ))}
            </fieldset>
          </div>
          <div className="token-create-row">
            <label id={id + "-duration-label"} htmlFor={id + "-duration"}>
              有效期
            </label>
            <div className="token-expiry-setting">
              <Select
                id={id + "-duration"}
                aria-labelledby={id + "-duration-label"}
                options={EXPIRIES}
                value={String(expiresIn)}
                disabled={creating}
                onValueChange={(v) => manager.setExpiresIn(Number(v))}
              />
              <output aria-live="polite">
                {expiresIn > 0
                  ? dayjs().add(expiresIn, "second").format("YYYY-MM-DD") + " 到期"
                  : ""}
              </output>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
