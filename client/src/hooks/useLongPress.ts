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
  const cancel = () => {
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
    if (disabled || event.pointerType === "mouse") return;
    cancel();
    triggeredRef.current = false;
    startRef.current = { x: event.clientX, y: event.clientY };
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      triggeredRef.current = true;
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

  /** 指针抬起后结束计时。 */
  const onPointerUp: PointerEventHandler<T> = () => cancel();
  /** 系统接管指针时取消长按。 */
  const onPointerCancel: PointerEventHandler<T> = () => cancel();
  /** 指针移出目标后取消长按。 */
  const onPointerLeave: PointerEventHandler<T> = () => cancel();

  /**
   * 消费并清除长按标记，避免后续点击再次执行。
   * @returns 刚才的手势是否已触发长按。
   */
  const consumeTriggered = () => {
    if (!triggeredRef.current) return false;
    triggeredRef.current = false;
    return true;
  };

  return {
    consumeTriggered,
    longPressProps: {
      onPointerCancel,
      onPointerDown,
      onPointerLeave,
      onPointerMove,
      onPointerUp,
    },
  };
}
