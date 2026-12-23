import type { ReactElement } from "react";
import AppProvider from "./AppProvider";
import { RouteWrapper } from "./Route";
/**
 * 组装应用级上下文后渲染路由，页面可以共用同一份缓存和会话。
 * @returns 应用根节点。
 */
function App(): ReactElement {
  return (
    <AppProvider>
      <RouteWrapper />
    </AppProvider>
  );
}

export default App;
