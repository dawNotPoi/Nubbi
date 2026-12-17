import type { MeetingInviteResult } from "@shared/contracts/meeting";

/** 邀请展示使用的公开会议信息。 */
export type MeetingInvitation = { id: string; title: string; startTime?: string | number | Date };

/**
 * @param meeting 公开会议信息。
 * @param origin 当前站点来源。
 * @param grant 服务端确认的分享权限。
 * @returns 展示字段及包含相同链接的完整邀请。
 */
export function buildMeetingInvitation(
  meeting: MeetingInvitation,
  origin: string,
  grant: MeetingInviteResult,
): { title: string; time: string; url: string; text: string } {
  const url = new URL(`/meeting/${encodeURIComponent(meeting.id)}`, origin);
  if (grant.kind === "verified")
    url.hash = new URLSearchParams({ invite: grant.inviteCode }).toString();
  const date = meeting.startTime === undefined ? null : new Date(meeting.startTime);
  const time =
    date && !Number.isNaN(date.getTime())
      ? date.toLocaleString("zh-CN", {
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })
      : "";
  const title = meeting.title || "会议";
  const hint =
    grant.kind === "password_required"
      ? "登录后请输入会议密码。"
      : "打开链接并登录，即可进入入会准备页。";
  const text = `邀请你参加：${title}\n${time ? "时间：" + time + "\n" : ""}会议链接：${url.href}\n${hint}`;
  return { title, time, url: url.href, text };
}
