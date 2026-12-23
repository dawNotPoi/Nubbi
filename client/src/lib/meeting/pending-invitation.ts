// 登录可能重建整页。仅在当前标签页衔接一条会议邀请，兑换后立即清除。
const STORAGE_KEY = "nubbi:pending-meeting-invitation";
let pending = "";

/**
 * @returns 无返回值。在认证导航读取地址前取出分享码，避免把它转写到登录查询串。
 */
export function captureMeetingInvitation(): void {
  const url = new URL(window.location.href);
  const room = /^\/meeting\/([a-f\d]{24})\/?$/i.exec(url.pathname);
  const params = new URLSearchParams(url.hash.slice(1));
  const code = params.get("invite");
  if (!room || code === null) return;
  // 损坏的邀请也要覆盖旧值，让房间回到正常的手动验密流程。
  pending = room[1].toLowerCase() + ":" + (/^[\w-]{43}$/.test(code) ? code : "invalid");
  try {
    sessionStorage.setItem(STORAGE_KEY, pending);
  } catch {
    /* 存储不可用时仍可在当前文档兑换。 */
  }
  params.delete("invite");
  url.hash = params.toString();
  window.history.replaceState(window.history.state, "", url);
}

/**
 * @param roomId 当前会议。
 * @returns 匹配会议的待兑换分享码。
 */
export function pendingMeetingInvitation(roomId: string): string | undefined {
  let entry = pending;
  if (!entry) {
    try {
      entry = sessionStorage.getItem(STORAGE_KEY) ?? "";
    } catch {
      /* 当前标签页可能禁用存储。 */
    }
  }
  const prefix = roomId.toLowerCase() + ":";
  return entry.startsWith(prefix) ? entry.slice(prefix.length) : undefined;
}

/**
 * @param roomId 已完成验证或结束的会议。
 * @returns 无返回值。
 */
export function clearMeetingInvitation(roomId: string): void {
  if (!pendingMeetingInvitation(roomId)) return;
  pending = "";
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* 内存中的邀请已清除。 */
  }
}
