/** 会议模块统一的 Socket.IO 事件名契约。 */
export const MEETING_EVENTS = {
  JOIN: "meeting:join",
  LEAVE: "meeting:leave",
  MEDIA_SYNC: "meeting:media-sync",
  MEMBERS: "meeting:members",
  RTC_NEGOTIATE: "meeting:rtc-negotiate",
  RTC_SESSION: "meeting:rtc-session",
  RTC_SIGNAL: "meeting:rtc-signal",
  COMMENT_SEND: "meeting:comment-send",
  COMMENTS: "meeting:comments",
  END: "meeting:end",
  ENDED: "meeting:ended",
  KICKED: "meeting:kicked",
  PING: "meeting:ping",
} as const;
