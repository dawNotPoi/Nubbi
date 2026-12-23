import { useRef, type PointerEventHandler } from "react";

type UseLongPressOptions = {
  delay?: number;
  disabled?: boolean;
  movementThreshold?: number;
  hapticMs?: number;
};

interface LongPressHandlers<T extends HTMLElement> {
  consumeTriggered: () => boolean;
  longPressProps: {
    onPointerCancel: PointerEventHandler<T>;
    onPointerDown: PointerEventHandler<T>;
    onPointerLeave: PointerEventHandler<T>;
    onPointerMove: PointerEventHandler<T>;
    onPointerUp: PointerEventHandler<T>;
  };
}

/**
 * 选择态可能移除原按钮，浏览器会把抬手后的点击发给重排后位于指下的另一行。
 * 在原始触摸目标上取消这次合成点击，正常点按和滚动不注册拦截器。
 * @param target 长按开始时的按钮。
 * @returns 无返回值。
 */
function preventLongPressClick(target: HTMLElement): void {
  const controller = new AbortController();
  const { signal } = controller;

  /**
   * @param event 结束或取消本次手势的触摸事件。
   * @returns 无返回值。
   */
  function finishTouch(event: TouchEvent): void {
    controller.abort();
    if (event.type === "touchend" && event.cancelable) event.preventDefault();
  }

  target.addEventListener("touchend", finishTouch, { passive: false, signal });
  target.addEventListener("touchcancel", finishTouch, { signal });
}

/**
 * 跟踪触屏长按，移动超过阈值时取消，忽略鼠标操作。
 * @param onLongPress 长按成立后执行的回调。
 * @param options 等待时间、允许位移与禁用条件。
 * @returns 指针事件处理器及本次长按的消费状态。
 */
export function useLongPress<T extends HTMLElement>(
  onLongPress: () => void,
  {
    delay = 460,
    disabled = false,
    hapticMs = 12,
    movementThreshold = 10,
  }: UseLongPressOptions = {},
): LongPressHandlers<T> {
  const timerRef = useRef<number | null>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const triggeredRef = useRef(false);

  /**
   * 移除等待中的长按计时，防止抬手后仍触发。
   * @returns 无返回值。
   */
  const cancel = (): void => {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    startRef.current = null;
  };

  /**
   * 仅为可用的触屏操作记录起点并启动长按计时。
   * @param event 指针按下事件。
   * @returns 无返回值。
   */
  const onPointerDown: PointerEventHandler<T> = (event) => {
    triggeredRef.current = false;
    if (disabled || event.pointerType === "mouse" || !event.isPrimary) return;
    cancel();
    const { currentTarget, pointerType } = event;
    startRef.current = { x: event.clientX, y: event.clientY };
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (!currentTarget.isConnected) return;
      // 触屏从原目标阻止合成点击，触控笔仍由行内点击处理器消费长按标记。
      if (pointerType === "touch") preventLongPressClick(currentTarget);
      triggeredRef.current = pointerType !== "touch";
      onLongPress();
      if (hapticMs > 0 && navigator.vibrate) navigator.vibrate(hapticMs);
    }, delay);
  };

  /**
   * 指针移动超过阈值时撤销长按，避免干扰滚动。
   * @param event 指针移动事件。
   * @returns 无返回值。
   */
  const onPointerMove: PointerEventHandler<T> = (event) => {
    const start = startRef.current;
    if (!start || timerRef.current == null) return;
    const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (distance > movementThreshold) cancel();
  };

  /**
   * 消费并清除长按标记，避免后续点击再次执行。
   * @returns 刚才的手势是否已触发长按。
   */
  const consumeTriggered = (): boolean => {
    if (!triggeredRef.current) return false;
    triggeredRef.current = false;
    return true;
  };

  return {
    consumeTriggered,
    longPressProps: {
      onPointerCancel: cancel,
      onPointerDown,
      onPointerLeave: cancel,
      onPointerMove,
      onPointerUp: cancel,
    },
  };
}
