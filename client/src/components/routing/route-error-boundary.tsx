import { Component, type ErrorInfo, type ReactElement, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/routes";

type RouteErrorBoundaryProps = {
  children: ReactNode;
  scope: "page" | "navigation";
  resetKey: string;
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

  /** @returns 正常内容或适配当前范围的错误恢复界面。 */
  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    const recovery: ReactElement = (
      <div className="w-full max-w-md rounded-panel border border-border-row bg-surface p-5 shadow-soft">
        <h1 className="text-[20px] font-semibold leading-7">
          {this.props.scope === "page" ? "页面加载失败" : "导航加载失败"}
        </h1>
        <p className="mt-2 text-[14px] leading-6 text-text-muted">
          请重新加载，或返回首页继续使用。
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button
            className="min-h-11"
            variant="outline"
            onClick={() => window.location.reload()}
            type="button"
          >
            重新加载
          </Button>
          <Button asChild className="min-h-11" variant="primary">
            <a href={routes.home}>返回首页</a>
          </Button>
        </div>
      </div>
    );

    return (
      <div
        role="alert"
        className={this.props.scope === "page"
          ? "flex min-h-[100dvh] items-center justify-center bg-surface px-5 py-8 text-text-primary"
          : "fixed inset-x-0 bottom-0 z-40 flex justify-center bg-surface px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 text-text-primary"}
      >
        {recovery}
      </div>
    );
  }
}
