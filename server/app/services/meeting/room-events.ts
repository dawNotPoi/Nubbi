import logger from "@/common/logger";

/** 会议结束原因标识。 */
export type MeetingRoomClosureReason = "host_ended" | "deleted" | "expired";

/** 会议房间关闭事件。 */
export type MeetingRoomClosure = {
  roomId: string;
  endedBy: string;
  reason?: MeetingRoomClosureReason;
};

/** 由登录账号、页面及本次连接共同标识的入会身份，不随成员表广播。 */
export type MeetingMemberIdentity = {
  roomId: string;
  userId: string;
  peerId: string;
  clientSessionId: string;
  attemptId: number;
};

/** 会议房间关闭事件的监听器类型。 */
type MeetingRoomClosureListener = (
  event: MeetingRoomClosure,
) => void | Promise<void>;

/** 查询会议房间是否受活跃保护（有人在线或处于超时空房宽限期）的函数类型。 */
type ActiveMeetingRoomChecker = (roomId: string) => boolean;

/** 处理 HTTP 离会兜底请求的回调函数类型。 */
type MeetingLeaveHandler = (request: MeetingMemberIdentity) => void;

const closureListeners = new Set<MeetingRoomClosureListener>();
let activeRoomChecker: ActiveMeetingRoomChecker | null = null;
let leaveHandler: MeetingLeaveHandler | null = null;

/**
 * 订阅会议房间关闭事件，返回取消订阅函数。
 * @param listener 房间关闭回调。
 * @returns 取消订阅函数。
 */
export const subscribeMeetingRoomClosure = (
  listener: MeetingRoomClosureListener,
): (() => void) => {
  closureListeners.add(listener);
  return (): void => {
    closureListeners.delete(listener);
  };
};

/**
 * 通知所有监听者会议房间已关闭，单个监听失败不影响其他监听者。
 * @param event 房间关闭信息。
 * @returns 所有监听器执行完毕后的 Promise。
 */
export const notifyMeetingRoomClosure = (
  event: MeetingRoomClosure,
): Promise<void> =>
  Promise.all(
    [...closureListeners].map((listener) =>
      Promise.resolve(listener(event)).catch((error: unknown) => {
        logger.error("会议房间关闭通知处理失败", {
          roomId: event.roomId,
          error,
        });
      }),
    ),
  ).then(() => undefined);

/**
 * 注册房间活跃态查询器，避免业务服务层直接依赖 Socket 层。
 * @param checker 判断房间是否应免于自动过期的函数。
 * @returns 取消注册函数。
 */
export const registerActiveMeetingRoomChecker = (
  checker: ActiveMeetingRoomChecker,
): (() => void) => {
  activeRoomChecker = checker;
  return (): void => {
    if (activeRoomChecker === checker) activeRoomChecker = null;
  };
};

/**
 * 查询房间当前是否仍有在线成员或处于超时空房宽限期。
 * @param roomId 会议 ID。
 * @returns 房间是否受活跃保护。
 */
export const isMeetingRoomActiveInMemory = (roomId: string): boolean => {
  if (!roomId || !activeRoomChecker) return false;
  return activeRoomChecker(roomId);
};

/**
 * 注册 HTTP 离会兜底处理器，供页面关闭时立即移除房间成员。
 * @param handler 离会处理函数。
 * @returns 取消注册函数。
 */
export const registerMeetingLeaveHandler = (
  handler: MeetingLeaveHandler,
): (() => void) => {
  leaveHandler = handler;
  return (): void => {
    if (leaveHandler === handler) leaveHandler = null;
  };
};

/**
 * 触发房间成员离会兜底清理。
 * @param request 已鉴权用户的离会目标信息。
 * @returns 无返回值。
 */
export const notifyMeetingMemberLeave = (
  request: MeetingMemberIdentity,
): void => {
  try {
    leaveHandler?.(request);
  } catch (error: unknown) {
    logger.error("处理会议离会兜底失败", { roomId: request.roomId, error });
  }
};
