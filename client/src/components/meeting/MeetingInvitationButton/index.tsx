import { Modal } from "@/components/ui/dialog";
import { getMeetingInvitation } from "@/api/meeting";
import type { MeetingInviteResult } from "@shared/contracts/meeting";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { toast as message } from "@/components/ui/toast";
import { Check, ChevronRight, Copy, Link2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactElement } from "react";
import { buildMeetingInvitation, type MeetingInvitation } from "./model";
import "../meeting-dialog.css";

type InvitationProps = MeetingInvitation & { hasPassword?: boolean; accessToken?: string };

interface InvitationButtonProps extends InvitationProps {
  initiallyOpen?: boolean;
  hideTrigger?: boolean;
  onClose?: () => void;
  trigger?: Pick<ButtonProps, "variant" | "size" | "aria-label"> & { label: string };
}

/**
 * @param props 会议信息、当前参会者的凭证及弹窗控制。
 * @returns 邀请入口与分享弹窗。
 */
export default function MeetingInvitationButton(
  props: InvitationButtonProps,
): ReactElement {
  const [open, setOpen] = useState(props.initiallyOpen ?? false);
  const { trigger } = props;
  return (
    <>
      {!props.hideTrigger && (
        <Button
          variant={trigger?.variant ?? "outline"}
          size={trigger?.size}
          aria-label={trigger?.["aria-label"]}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          {trigger?.label ?? "邀请参会"}
        </Button>
      )}
      {open && (
        <InvitationDialog
          key={props.id}
          {...props}
          onClose={() => {
            setOpen(false);
            props.onClose?.();
          }}
        />
      )}
    </>
  );
}

/** 只在弹窗打开时获取分享码，关闭弹窗即释放当前邀请与手输密码。 */
function InvitationDialog({
  id,
  title,
  startTime,
  hasPassword,
  accessToken,
  onClose,
}: InvitationProps & { onClose: () => void }): ReactElement {
  const [grant, setGrant] = useState<MeetingInviteResult | null>(
    hasPassword === false ? { kind: "plain" } : null,
  );
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [verifying, setVerifying] = useState(false);
  const [copying, setCopying] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showFullText, setShowFullText] = useState(false);
  const passwordId = useId();
  const linkId = useId();
  const fullTextPanelId = useId();
  const linkInputRef = useRef<HTMLInputElement>(null);
  const fullTextRef = useRef<HTMLTextAreaElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (hasPassword === false) return;
    const controller = new AbortController();
    getMeetingInvitation({ id, accessToken }, controller.signal)
      .then((nextGrant) => {
        if (!controller.signal.aborted) setGrant(nextGrant);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "生成邀请失败");
      });
    return () => controller.abort();
  }, [id, hasPassword, accessToken, attempt]);
  const invitation =
    grant && buildMeetingInvitation({ id, title, startTime }, window.location.origin, grant);

  /** 邀请人只需验密一次，同一个生成的链接可以交给多位收件人。 */
  async function verifyPassword(): Promise<void> {
    if (verifying || !password) return;
    setVerifying(true);
    setError("");
    try {
      const nextGrant = await getMeetingInvitation({ id, password });
      setGrant(nextGrant);
      setPassword("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "验证失败，请重试");
    } finally {
      setVerifying(false);
    }
  }

  /** 单点复制会议链接，剪贴板不可用时直接全选链接文本便于手动复制。 */
  const copyLink = async (): Promise<void> => {
    if (!invitation) return;
    try {
      await navigator.clipboard.writeText(invitation.url);
      setLinkCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setLinkCopied(false);
        copyTimerRef.current = null;
      }, 1800);
      message.success("会议链接已复制");
    } catch {
      linkInputRef.current?.focus();
      linkInputRef.current?.select();
      message.warning("无法自动复制，请手动复制会议链接。");
    }
  };

  /** 复制完整邀请文字，失败时自动展开只读文本区并全选。 */
  const copy = async (): Promise<void> => {
    if (!invitation) return;
    setCopying(true);
    try {
      await navigator.clipboard.writeText(invitation.text);
      message.success("邀请已复制");
    } catch {
      setShowFullText(true);
      window.requestAnimationFrame(() => {
        fullTextRef.current?.focus();
        fullTextRef.current?.select();
      });
      message.warning("无法自动复制，请手动复制邀请文字。");
    } finally {
      setCopying(false);
    }
  };

  return (
    <Modal
      open
      fixedHeader
      onCancel={onClose}
      title="邀请参会"
      className="home-workspace meeting-dialog"
      bodyClassName="meeting-dialog-body"
      footer={
        <div className="meeting-dialog-actions">
          <Button
            variant={grant?.kind === "password_required" ? "outline" : "primary"}
            icon={<Copy />}
            loading={copying}
            disabled={!invitation || verifying}
            onClick={() => void copy()}
          >
            {grant?.kind === "password_required" ? "复制普通邀请" : "复制邀请"}
          </Button>
        </div>
      }
    >
      {!grant && !error && <p role="status">正在生成邀请链接…</p>}
      {error && (
        <p role="alert" className="text-sm text-[var(--danger-text)]">
          {error}
        </p>
      )}
      {!grant && error && (
        <Button
          variant="outline"
          onClick={() => {
            setError("");
            setAttempt(attempt + 1);
          }}
        >
          重新生成
        </Button>
      )}
      {grant && invitation && (
        <>
          <div className="meeting-invitation-summary">
            <h3>{invitation.title}</h3>
            {invitation.time && <p>{invitation.time}</p>}
          </div>
          {grant.kind === "password_required" && (
            <form
              className="mt-4 grid gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void verifyPassword();
              }}
            >
              <label htmlFor={passwordId} className="text-sm font-medium text-text-primary">
                会议密码
              </label>
              <PasswordInput
                id={passwordId}
                autoComplete="off"
                maxLength={200}
                placeholder="输入会议密码以生成免密链接"
                value={password}
                disabled={verifying}
                onChange={(event) => setPassword(event.target.value)}
              />
              <Button
                className="justify-self-start"
                type="submit"
                variant="primary"
                disabled={!password}
                loading={verifying}
              >
                生成免输密码链接
              </Button>
            </form>
          )}
          <div className="meeting-invitation-link">
            <label htmlFor={linkId} className="meeting-invitation-link-label">
              <Link2 size={15} aria-hidden="true" />
              {grant.kind === "verified"
                ? "免输密码链接"
                : grant.kind === "password_required"
                  ? "普通链接（入会需输密码）"
                  : "会议链接"}
            </label>
            <div className="meeting-invitation-link-field">
              <Input
                ref={linkInputRef}
                id={linkId}
                readOnly
                value={invitation.url}
                onFocus={(event) => event.target.select()}
              />
              <Button
                variant="ghost"
                size="icon-sm"
                pressable
                className="meeting-invitation-link-copy"
                data-copied={linkCopied || undefined}
                aria-label="复制会议链接"
                title="复制会议链接"
                onClick={() => void copyLink()}
              >
                {linkCopied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              </Button>
            </div>
          </div>
          <div className="meeting-invitation-text">
            <button
              type="button"
              className="meeting-invitation-text-toggle"
              aria-expanded={showFullText}
              aria-controls={fullTextPanelId}
              onClick={() => setShowFullText((opened) => !opened)}
            >
              <ChevronRight size={15} aria-hidden="true" />
              <span>完整邀请文字</span>
            </button>
            {showFullText && (
              <div id={fullTextPanelId} className="meeting-invitation-text-panel">
                <Textarea
                  ref={fullTextRef}
                  aria-label="会议邀请内容"
                  readOnly
                  value={invitation.text}
                  rows={5}
                  onFocus={(event) => event.target.select()}
                />
              </div>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
