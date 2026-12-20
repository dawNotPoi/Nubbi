import { Component, type ErrorInfo, type ReactElement, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/routes";
import { NubbiBrand } from "@/components/brand/NubbiBrand";
import { FileWarning, RefreshCw } from "lucide-react";

type RouteErrorBoundaryProps = {
  children: ReactNode;
  scope: "page" | "navigation";
  resetKey: string;
  authPage?: boolean;
};

type RouteErrorBoundaryState = {
  error: Error | null;
  resetKey: string;
};

/**
 * 为路由内容和导航提供错误兜底，正常导航不重挂载仍可用的子树。
 * @param props 子树、诊断范围和导航恢复标识。
 * @returns 可恢复的错误界面或正常内容。
 */
export class RouteErrorBoundary extends Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { error: null, resetKey: this.props.resetKey };

  /**
   * 只在导航标识变化时释放旧异常，不通过组件 key 清空正常页面状态。
   * @param props 最新导航属性。
   * @param state 当前错误与已处理的导航标识。
   * @returns 需要恢复时的新状态，否则不更新。
   */
  static getDerivedStateFromProps(
    props: RouteErrorBoundaryProps,
    state: RouteErrorBoundaryState,
  ): Partial<RouteErrorBoundaryState> | null {
    return props.resetKey === state.resetKey ? null : { error: null, resetKey: props.resetKey };
  }

  /**
   * 捕获子树异常，保留当前导航标识用于后续恢复。
   * @param error 子树渲染异常。
   * @returns 当前错误状态。
   */
  static getDerivedStateFromError(error: Error): Partial<RouteErrorBoundaryState> {
    return { error };
  }

  /**
   * 把诊断信息留在控制台，产品界面只提供恢复操作。
   * @param error 捕获的异常。
   * @param info React 组件栈。
   * @returns 无返回值。
   */
  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[route-runtime:${this.props.scope}]`, error, info);
  }

  /**
   * @returns 正常内容或适配当前范围的错误恢复界面。
   */
  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    if (this.props.authPage && this.props.scope === "page") {
      return (
        <main
          role="alert"
          className="flex min-h-[100dvh] items-center justify-center bg-surface-subtle px-[max(16px,env(safe-area-inset-left),env(safe-area-inset-right))] py-[max(24px,env(safe-area-inset-top),env(safe-area-inset-bottom))] text-text-primary"
        >
          <section className="w-full max-w-[440px] rounded-panel border border-border-row bg-surface p-6 sm:p-8">
            <NubbiBrand size="md" />
            <h1 className="mt-6 text-[24px] font-semibold leading-snug">页面暂时无法打开</h1>
            <p className="mt-3 text-sm leading-6 text-text-muted">
              请检查网络后重新加载，或返回登录入口再试一次。
            </p>
            <Button
              className="mt-6 h-12 w-full"
              variant="primary"
              onClick={() => window.location.reload()}
            >
              重新加载
            </Button>
            <Button asChild className="mt-2 min-h-11 w-full" variant="link">
              <a href={routes.login}>返回登录</a>
            </Button>
          </section>
        </main>
      );
    }

    const recovery: ReactElement = (
      <div className="w-full max-w-sm text-center">
        <span
          className="mx-auto mb-5 grid size-12 place-items-center rounded-panel bg-bg-panel text-text-muted"
          aria-hidden="true"
        >
          <FileWarning className="size-6" strokeWidth={1.5} />
        </span>
        <h1 className="text-lg font-medium leading-7">
          {this.props.scope === "page" ? "暂时无法显示此页面" : "导航暂时不可用"}
        </h1>
        <p className="mt-2 text-[14px] leading-6 text-text-muted">
          重新加载试试，也可以先返回首页。
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button
            size="lg"
            variant="primary"
            icon={<RefreshCw />}
            onClick={() => window.location.reload()}
            type="button"
          >
            重新加载
          </Button>
          <Button asChild size="lg" variant="ghost">
            <a href={routes.home}>返回首页</a>
          </Button>
        </div>
      </div>
    );

    return (
      <div
        role="alert"
        className={
          this.props.scope === "page"
            ? "flex min-h-full items-center justify-center bg-canvas px-5 py-12 text-text-primary"
            : "fixed inset-x-0 bottom-0 z-[var(--z-mobile-nav)] flex justify-center border-t border-border-row bg-surface px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-5 text-text-primary"
        }
      >
        {recovery}
      </div>
    );
  }
}
