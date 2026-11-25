/**
 * 延迟执行最后一次调用。
 * @param fn 需要防抖的回调。
 * @param delay 防抖延迟毫秒数。
 * @returns 保留调用上下文与入参类型的防抖函数。
 */
export const debounceWrapper = <Context, Args extends unknown[]>(
  fn: (this: Context, ...args: Args) => unknown,
  delay = 1000,
) => {
  let timeoutId: ReturnType<typeof setTimeout>;
  return function (this: Context, ...args: Args) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      fn.apply(this, args);
    }, delay);
  };
};

/**
 * 延迟执行最后一次调用，支持立即提交或取消。
 * @param fn 需要防抖的回调。
 * @param delay 防抖延迟毫秒数。
 * @returns 保留调用上下文与入参类型的防抖函数。
 */
export const debounceWithControls = <Context, Args extends unknown[]>(
  fn: (this: Context, ...args: Args) => unknown,
  delay = 1000,
) => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let pendingCall:
    | {
        context: Context;
        args: Args;
      }
    | undefined;

  const debounced = function (
    this: Context,
    ...args: Args
  ) {
    pendingCall = { context: this, args };
    if (timeoutId) clearTimeout(timeoutId);

    timeoutId = setTimeout(() => {
      timeoutId = undefined;
      if (!pendingCall) return;
      fn.apply(pendingCall.context, pendingCall.args);
      pendingCall = undefined;
    }, delay);
  };

  debounced.flush = () => {
    if (!timeoutId || !pendingCall) return;

    clearTimeout(timeoutId);
    timeoutId = undefined;
    fn.apply(pendingCall.context, pendingCall.args);
    pendingCall = undefined;
  };

  debounced.cancel = () => {
    if (timeoutId) clearTimeout(timeoutId);
    timeoutId = undefined;
    pendingCall = undefined;
  };

  return debounced;
};

// 格式化文件大小
export const formatFileSize = (bytes: number): string => {
  if (bytes == null || bytes === undefined) return "--";
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};

// 格式化持续时间
export const formatDuration = (milliseconds: number): string => {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}小时${minutes % 60}分钟`;
  } else if (minutes > 0) {
    return `${minutes}分钟${seconds % 60}秒`;
  } else {
    return `${seconds}秒`;
  }
};
