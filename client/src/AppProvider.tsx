import { QueryClientProvider } from "@tanstack/react-query";
import { Provider, createStore } from "jotai";
import { queryClientAtom } from "jotai-tanstack-query";
import { useHydrateAtoms } from "jotai/utils";
import { useSyncExternalStore, type PropsWithChildren, type ReactElement } from "react";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/toast";
import UploadLifecycle from "@/components/upload/UploadLifecycle";
import { RoutePending } from "@/components/routing/route-pending";
import { isAuthNavigating, subscribeAuthNavigation } from "@/lib/auth/auth-navigation";
import { queryClient } from "./utils/queryClient";

const appStore = createStore();

/** @param props 应用子树。 @returns 共用查询缓存的组件树。 */
function HydrateQueryClient({ children }: PropsWithChildren): ReactElement {
  useHydrateAtoms([[queryClientAtom, queryClient]]);
  return <>{children}</>;
}

/**
 * 身份导航期间卸载旧业务树，其余时间由页面直接订阅原生会话。
 * @param props 应用子树。
 * @returns 应用上下文或导航期间的轻量进度。
 */
export default function AppProvider({ children }: PropsWithChildren): ReactElement {
  const navigating = useSyncExternalStore(subscribeAuthNavigation, isAuthNavigating, isAuthNavigating);
  if (navigating) return <RoutePending label="正在更新登录状态" />;
  return (
    <QueryClientProvider client={queryClient}>
      <Provider store={appStore}>
        <HydrateQueryClient>
          <UploadLifecycle />
          {children}
          <ConfirmDialogHost />
          <Toaster />
        </HydrateQueryClient>
      </Provider>
    </QueryClientProvider>
  );
}
