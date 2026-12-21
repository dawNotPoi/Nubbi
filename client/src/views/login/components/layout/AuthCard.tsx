import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type PropsWithChildren,
  type ReactElement,
} from "react";
import type { authText } from "../../model/authText";

interface AuthCardProps {
  step: keyof typeof authText.pages;
  text: { title: string; description?: string; documentTitle: string };
  focusHeading?: boolean;
}

/**
 * 组合认证步骤的标题与内容，并统一处理页面标题、焦点和输入法。
 * @param props 当前步骤、展示文案、聚焦方式与业务表单。
 * @returns 保留共用样式的认证内容区域。
 */
export function AuthCard({
  step,
  text,
  focusHeading = false,
  children,
}: PropsWithChildren<AuthCardProps>): ReactElement {
  const formRef = useRef<HTMLDivElement>(null);
  const { documentTitle } = text;

  useEffect(() => {
    if (focusHeading) {
      formRef.current?.querySelector<HTMLHeadingElement>("h1")?.focus({ preventScroll: true });
      return;
    }
    // 触控环境由用户主动唤起键盘，避免首次展示和入口切换时压缩首屏。
    if (!window.matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)").matches)
      return;
    formRef.current
      ?.querySelector<HTMLInputElement>("input:not(:disabled)")
      ?.focus({ preventScroll: true });
  }, [step, focusHeading]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = documentTitle;
    return () => {
      document.title = previousTitle;
    };
  }, [documentTitle]);

  /**
   * 中文候选确认不同时触发表单提交。
   * @param event 认证区域的键盘事件。
   * @returns 无返回值。
   */
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229))
      event.preventDefault();
  };

  return (
    <div className="auth-form" data-auth-step={step} ref={formRef} onKeyDown={handleKeyDown}>
      <header className="auth-card-header">
        <h1 className="auth-card-title" tabIndex={-1}>
          {text.title}
        </h1>
        {text.description && <p className="auth-card-description">{text.description}</p>}
      </header>
      <div className="auth-card-body">{children}</div>
    </div>
  );
}
