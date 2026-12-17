import { collectPages, collectUniquePages } from "./collectPages";
import request, { getJson } from "./request";
import type {
  CreateMeetingBody,
  MeetingComment,
  MeetingInvitationBody,
  ValidateMeetingAccessBody,
  MeetingInviteResult,
  MeetingAccessResult,
} from "@shared/contracts/meeting";

/** 查看会议时读取公开字段，时间来自 JSON，旧记录可能没有结束时间。 */
export interface Meeting {
  _id: string;
  title: string;
  hostId: string;
  startTime: string;
  createdAt: string;
  duration: number;
  hasPassword?: boolean;
  endedAt?: string | null;
}

/**
 * @returns 当前账号主持的会议，按创建时间倒序。
 */
export function getHostedMeetings(): Promise<Meeting[]> {
  return collectPages((pagination) => getJson("meeting/findMyMeeting", pagination));
}

/**
 * @param data 会议表单。
 * @returns 服务端返回的公开会议，供创建成功后邀请使用。
 */
export function createMeeting(data: CreateMeetingBody): Promise<Meeting> {
  return request("meeting/create", data);
}

/**
 * 提交会议删除请求，调用方负责操作前的确认。
 * @param meetingId 要删除的会议标识。
 * @returns 被删除的会议记录。
 */
export function deleteMeeting(meetingId: string): Promise<Meeting> {
  return request(`meeting/delete?_id=${meetingId}`, {}, "delete");
}

/**
 * 按会议 ID 合并跨页重复项，避免分页过程中插入新会议导致同一场显示两次。
 * @returns 当前账号可浏览的全部会议。
 */
export function getAllMeetings(): Promise<Meeting[]> {
  return collectUniquePages((pagination) => getJson("meeting/list", pagination));
}

/**
 * 读取入会准备页需要的公开会议资料。
 * @param id 分享链接或路由中的会议标识。
 * @returns 会议资料，不存在时数据为 null。
 */
export function getMeetingById(id: string): Promise<Meeting | null> {
  return getJson("meeting/findById", { id });
}

/**
 * @param id 主持的会议 ID。
 * @returns 完整评论集合。
 */
export function getMeetingComments(id: string): Promise<MeetingComment[]> {
  return collectPages((pagination) => getJson("meeting/comments", { id, ...pagination }));
}

/**
 * @param body 目标会议和邀请人的凭证或密码。
 * @param signal 弹窗关闭或切换会议时取消请求。
 * @returns 可以分享的邀请形式。
 */
export function getMeetingInvitation(
  body: MeetingInvitationBody,
  signal?: AbortSignal,
): Promise<MeetingInviteResult> {
  return request("meeting/invitation", body, "post", { signal });
}

/**
 * @param body 房间标识和入会验证信息。
 * @returns 验证通过后的凭证或本次拒绝的原因。
 */
export function validateMeetingAccess(
  body: ValidateMeetingAccessBody,
): Promise<MeetingAccessResult> {
  return request("meeting/validateAccess", body);
}
