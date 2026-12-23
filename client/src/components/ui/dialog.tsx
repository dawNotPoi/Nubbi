import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import {
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { X } from "lucide-react";
import { Button, type ButtonProps } from "./button";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/useIsMobile";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "./sheet";

/** 对话框组合原语。 */
export const Dialog = BaseDialog.Root;
/** 将自定义对话框内容放到页面浮层。 */
export const DialogPortal = BaseDialog.Portal;
/** 自定义面板使用与共享弹窗相同的遮罩及关闭行为。 */
export const DialogBackdrop = BaseDialog.Backdrop;
/** 自定义布局的模态容器，沿用对话框的焦点管理。 */
export const DialogPopup = BaseDialog.Popup;
/** 对话框触发器，使用 render 组合已有按钮。 */
export const DialogTrigger = BaseDialog.Trigger;
/** 对话框关闭动作。 */
export const DialogClose = BaseDialog.Close;
/** 对话框可访问标题。 */
export const DialogTitle = BaseDialog.Title;
/** 对话框可访问说明。 */
export const DialogDescription = BaseDialog.Description;

/** 业务弹窗的内容与动作契约。 */
export interface ModalProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactElement;
  title?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** 固定标题模式下为独立滚动区提供布局样式。 */
  bodyClassName?: string;
  /** 桌面弹窗打开时优先聚焦的控件。 */
  initialFocus?: RefObject<HTMLElement | null>;
  overlayClassName?: string;
  /** 子弹窗需要同时压暗页面与父弹窗时，由子层绘制遮罩。 */
  nestedBackdrop?: boolean;
  showClose?: boolean;
  /** 固定标题与关闭入口，仅正文滚动。 */
  fixedHeader?: boolean;
  /** 本次打开期间保持同一弹层，避免跨断点时卸载内部编辑器。 */
  keepPresentationWhileOpen?: boolean;
  maskClosable?: boolean;
  onCancel?: () => void;
  onOk?: () => void | Promise<void>;
  okText?: string;
  cancelText?: string;
  confirmLoading?: boolean;
  okButtonProps?: Pick<ButtonProps, "disabled" | "variant">;
  width?: number | string;
  /** 自定义嵌套顺序，未设置时由桌面对话框或手机面板选择各自的层级。 */
  zIndexBase?: number;
}

/**
 * 基于 Dialog 原语统一弹窗，焦点锁定、Escape 和滚动锁由底座负责。
 * @param props 受控状态、标题、内容及明确的确认动作。
 * @returns 主题化、窄屏可滚动的弹窗。
 */
export function Modal({
  open,
  defaultOpen = false,
  onOpenChange,
  trigger,
  title,
  children,
  footer,
  className,
  bodyClassName,
  initialFocus,
  overlayClassName,
  nestedBackdrop,
  showClose = true,
  fixedHeader = false,
  keepPresentationWhileOpen = false,
  maskClosable = true,
  onCancel,
  onOk,
  okText,
  cancelText,
  confirmLoading = false,
  okButtonProps,
  width,
  zIndexBase,
}: ModalProps): ReactElement {
  const isMobile = useIsMobile();
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const visible = open ?? internalOpen;
  const [mobileAtOpen, setMobileAtOpen] = useState<boolean | null>(null);
  const preserve = visible && keepPresentationWhileOpen;
  if (preserve && mobileAtOpen === null) setMobileAtOpen(isMobile);
  if (!preserve && mobileAtOpen !== null) setMobileAtOpen(null);
  const busy = pending || confirmLoading;
  /**
   * 改变可见状态；沿用旧 Modal 契约，关闭（含 onOk 成功后的自动关闭）都会通知一次 onCancel，
   * 业务侧现有 onCancel 都按 onClose 语义使用，不要改成 AntD 只在用户取消时触发。
   */
  const changeOpen = (next: boolean): void => {
    setInternalOpen(next);
    onOpenChange?.(next);
    if (!next) onCancel?.();
  };
  /** 等待确认成功再关闭；业务负责展示失败原因。 */
  const submit = async (): Promise<void> => {
    if (inFlight.current || confirmLoading) return;
    inFlight.current = true;
    setPending(true);
    try {
      await onOk?.();
      changeOpen(false);
    } catch {
      /* 失败时保留弹窗和用户输入。 */
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };
  const actions =
    footer !== undefined ? (
      footer
    ) : okText || cancelText ? (
      <div className="mt-5 flex justify-end gap-2">
        {cancelText && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => changeOpen(false)}
            className="max-md:min-h-11"
          >
            {cancelText}
          </Button>
        )}
        {okText && (
          <Button
            variant={okButtonProps?.variant ?? "primary"}
            disabled={busy || okButtonProps?.disabled}
            loading={busy}
            onClick={() => void submit()}
            className="max-md:min-h-11"
          >
            {okText}
          </Button>
        )}
      </div>
    ) : null;
  if (mobileAtOpen ?? isMobile)
    return (
      <Sheet
        open={visible}
        onOpenChange={(next, details) => {
          if (busy && !next) {
            details.cancel();
            return;
          }
          changeOpen(next);
        }}
        disablePointerDismissal={!maskClosable}
      >
        {trigger && <SheetTrigger render={trigger} />}
        <SheetContent
          header={
            fixedHeader ? (
              <SheetTitle className={cn(!title && "sr-only")}>{title || "对话框"}</SheetTitle>
            ) : undefined
          }
          showClose={showClose && !busy}
          zIndexBase={zIndexBase}
          className={className}
          onClick={(event) => event.stopPropagation()}
        >
          {!fixedHeader && (
            <SheetTitle className={cn("mb-4 pr-12", !title && "sr-only")}>
              {title || "对话框"}
            </SheetTitle>
          )}
          {children}
          {actions}
        </SheetContent>
      </Sheet>
    );
  const viewportZIndex = zIndexBase === undefined ? "calc(var(--z-dialog) + 1)" : zIndexBase + 1;
  return (
    <BaseDialog.Root
      open={visible}
      onOpenChange={(next, details) => {
        if (busy && !next) {
          details.cancel();
          return;
        }
        changeOpen(next);
      }}
      disablePointerDismissal={!maskClosable}
    >
      {trigger && <BaseDialog.Trigger render={trigger} />}
      <BaseDialog.Portal>
        <BaseDialog.Backdrop
          forceRender={nestedBackdrop}
          className={cn("fixed inset-0 bg-[var(--modal-backdrop)]", overlayClassName)}
          style={{ zIndex: zIndexBase ?? "var(--z-dialog)" }}
          onClick={(event) => event.stopPropagation()}
        />
        <BaseDialog.Viewport
          className="fixed inset-0 flex items-center justify-center overflow-y-auto p-3 md:p-6"
          style={{ zIndex: viewportZIndex }}
          onClick={(event) => event.stopPropagation()}
        >
          <BaseDialog.Popup
            initialFocus={initialFocus}
            className={cn(
              "nubbi-dialog relative max-h-[calc(100dvh-24px)] w-full max-w-lg overflow-y-auto rounded-panel border border-border-row bg-surface p-5 text-text-primary shadow-[var(--shadow-popover)] outline-none",
              fixedHeader && "flex flex-col overflow-hidden md:max-h-[calc(100dvh-48px)]",
              className,
            )}
            style={width ? ({ width, maxWidth: "calc(100vw - 24px)" } as CSSProperties) : undefined}
            onClick={(event) => event.stopPropagation()}
          >
            <BaseDialog.Title
              className={cn(
                "mb-4 shrink-0 text-base font-medium",
                showClose && "pr-10",
                !title && "sr-only",
              )}
            >
              {title || "对话框"}
            </BaseDialog.Title>
            {showClose && (
              <BaseDialog.Close
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-2 top-2 size-11 md:size-8"
                    disabled={busy}
                    aria-label="关闭对话框"
                  />
                }
              >
                <X aria-hidden="true" />
              </BaseDialog.Close>
            )}
            {fixedHeader ? (
              <div
                className={cn(
                  "min-h-0 flex-auto overflow-y-auto overscroll-contain",
                  bodyClassName,
                )}
              >
                {children}
              </div>
            ) : (
              children
            )}
            {fixedHeader ? <div className="shrink-0">{actions}</div> : actions}
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
