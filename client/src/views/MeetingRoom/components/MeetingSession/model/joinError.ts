/**
 * 将入会失败原因码转换为面向用户的中文提示文案。
 * @param reason 服务端或连接层返回的错误原因标识。
 * @returns 对应的中文错误提示。
 */
export const getJoinErrorMessage = (reason?: string): string => {
  if (reason === "TIMEOUT" || reason === "JOIN_TIMEOUT") {
    return "加入会议超时，请检查网络后重试。";
  }
  if (reason === "DISCONNECTED") {
    return "网络已断开，连接恢复后将重新加入。";
  }
  if (reason === "JOIN_CANCELLED") return "本次入会已取消，请重试。";
  if (reason === "MEETING_ENDED") return "会议已结束";
  if (reason === "MEETING_NOT_FOUND") return "会议房间不存在";
  if (reason === "INVALID_ACCESS") return "入会凭证已失效，请重新验证";
  return "加入会议失败，请重新验证";
};
