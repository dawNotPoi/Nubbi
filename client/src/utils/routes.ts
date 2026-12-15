/** 全站路由路径；公开认证流程使用独立入口并共用页面布局。 */
export const routes = {
  root: "/",
  home: "/home",
  login: "/login",
  register: "/register",
  resetPassword: "/reset-password",
  meetings: "/meetings",
  file: "/file",
  noteLib: "/note-lib",
  noteTrash: "/note-trash",
  /**
   * 生成笔记地址，路由声明时可传入既有参数占位符。
   * @param id 笔记 ID 或路由参数 :Id。
   * @returns 笔记地址或匹配模式。
   */
  note: (id: string): string => `/note/${id}`,
  /**
   * 生成会议房间地址，路由声明时可传入既有参数占位符。
   * @param roomId 房间 ID 或路由参数 :roomId。
   * @returns 会议房间地址或匹配模式。
   */
  meeting: (roomId: string): string => `/meeting/${roomId}`,
};

export const isSafeInternalPath = (path?: string | null): path is string => {
  return !!path && path.startsWith("/") && !path.startsWith("//");
};

export const resolveReturnTo = (
  candidates: Array<string | null | undefined>,
  fallback = routes.home,
) => {
  return candidates.find(isSafeInternalPath) ?? fallback;
};
