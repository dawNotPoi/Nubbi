import { QueryClientProvider } from "@tanstack/react-query";
import { Provider, createStore, useAtomValue } from "jotai";
import { queryClientAtom } from "jotai-tanstack-query";
import { useHydrateAtoms } from "jotai/utils";
import {
  useLayoutEffect,
  useSyncExternalStore,
  type PropsWithChildren,
  type ReactElement,
} from "react";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/toast";
import UploadLifecycle from "@/components/upload/UploadLifecycle";
import { RoutePending } from "@/components/routing/RoutePending";
import { isAuthNavigating, subscribeAuthNavigation } from "@/lib/auth/auth-navigation";
import { paletteVariables } from "@/lib/appearance/colors";
import { activePresetAtom, darkModeAtom, displayPaletteAtom } from "@/store/atom/appearance";
import { queryClient } from "./utils/queryClient";

const appStore = createStore();

/**
 * @returns 在首次绘制前同步页面和浮层的主题，避免业务树随外观更新。
 */
function AppearanceSync(): null {
  const preset = useAtomValue(activePresetAtom);
  const dark = useAtomValue(darkModeAtom);
  const palette = useAtomValue(displayPaletteAtom);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.preset = palette ? "custom" : preset;
    root.dataset.scheme = dark ? "dark" : "light";
    root.style.removeProperty("color-scheme");
    root.style.removeProperty("background-color");
    root.style.removeProperty("--canvas");
    const variables = palette ? paletteVariables(palette) : {};
    for (const [name, value] of Object.entries(variables)) root.style.setProperty(name, value);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta)
      meta.content = palette?.page ?? getComputedStyle(root).getPropertyValue("--canvas").trim();
    return () => {
      for (const name of Object.keys(variables)) root.style.removeProperty(name);
    };
  }, [preset, dark, palette]);
  return null;
}

/**
 * @param props 应用子树。
 * @returns 共用查询缓存的组件树。
 */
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
  const navigating = useSyncExternalStore(
    subscribeAuthNavigation,
    isAuthNavigating,
    isAuthNavigating,
  );
  if (navigating) return <RoutePending label="正在更新登录状态" />;
  return (
    <QueryClientProvider client={queryClient}>
      <Provider store={appStore}>
        <AppearanceSync />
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
