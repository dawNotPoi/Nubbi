import { QueryClient } from "@tanstack/react-query";

/** 当前文档唯一的查询缓存；身份变化后随整页导航重新创建。 */
export const queryClient = new QueryClient();
