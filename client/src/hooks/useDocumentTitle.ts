import { useEffect } from "react";

/**
 * 为当前路由设置带品牌后缀的浏览器标签页标题，离开时恢复原值。
 * @param title 页面名称，不包含品牌后缀。
 * @returns 无返回值。
 */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} - NUBBI`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
