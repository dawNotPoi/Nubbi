import { useEffect, useRef, type PropsWithChildren, type ReactElement } from "react";
import { NubbiBrand } from "@/components/brand/NubbiBrand";
import { useIsMobile } from "@/hooks/useIsMobile";

/**
 * 在表单外保留单一品牌标识，短屏和软键盘场景只滚动整页。
 * @param props 登录、注册、验证或重置密码等既有认证内容。
 * @returns 桌面和手机共用的居中单栏认证页。
 */
export function AuthShell({ children }: PropsWithChildren): ReactElement {
  const shellRef = useRef<HTMLElement>(null);
  const mobile = useIsMobile();

  useEffect(() => {
    const shell = shellRef.current;
    const viewport = window.visualViewport;
    if (!mobile || !shell || !viewport) return;
    let frame = 0;

    /**
     * 延后一帧读取可视区域，兼顾键盘弹起和键盘已展开时的字段切换。
     * @returns 无返回值。
     */
    const revealInput = (): void => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const input = document.activeElement;
        if (viewport.scale !== 1 || !(input instanceof HTMLInputElement) || !shell.contains(input)) {
          return;
        }
        const rect = input.getBoundingClientRect();
        const top = viewport.offsetTop + 12;
        const bottom = viewport.offsetTop + viewport.height - Math.min(96, viewport.height / 4);
        if (rect.top < top || rect.bottom > bottom) {
          input.scrollIntoView({ block: "center", inline: "nearest" });
        }
      });
    };

    shell.addEventListener("focusin", revealInput);
    viewport.addEventListener("resize", revealInput);
    return () => {
      window.cancelAnimationFrame(frame);
      shell.removeEventListener("focusin", revealInput);
      viewport.removeEventListener("resize", revealInput);
    };
  }, [mobile]);

  return (
    <main ref={shellRef} className="auth-shell">
      <div className="auth-shell-content">
        <NubbiBrand size={48} showWordmark={false} className="auth-brand" />
        {children}
      </div>
    </main>
  );
}
