import { useState, type ReactElement } from "react";
import type { StageParticipant } from "../../types";

type ParticipantAvatarProps = {
  participant: StageParticipant;
  speaking?: boolean;
};

const AVATAR_TONES = ["blue", "teal", "slate", "violet"] as const;
const DEFAULT_AVATAR_SUFFIX = "/default.jpg";
type AvatarTone = (typeof AVATAR_TONES)[number];

/**
 * 按成员稳定标识映射到低饱和 Clarity 色组，避免重渲染时头像跳色。
 * @param seed 成员账户标识、会话标识或姓名。
 * @returns 头像色组名称。
 */
function getAvatarTone(seed: string): AvatarTone {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

/**
 * 过滤空值与默认占位图路径，仅保留真实的账户头像地址。
 * @param rawSrc 成员记录中的头像链接。
 * @returns 可直接渲染的真实头像地址；无效时返回空字符串。
 */
function normalizeAvatarSrc(rawSrc?: string): string {
  const trimmed = rawSrc?.trim() ?? "";
  if (!trimmed || trimmed === DEFAULT_AVATAR_SUFFIX || trimmed.endsWith(DEFAULT_AVATAR_SUFFIX)) {
    return "";
  }
  return trimmed;
}

/**
 * 提取成员姓名首字，英文统一转为大写首字母。
 * @param name 成员显示名称。
 * @returns 单个兜底展示字符。
 */
function getNameInitial(name: string): string {
  return Array.from(name.trim() || "?")[0]?.toUpperCase() || "?";
}

/**
 * 在视频画框、纯语音队列和成员列表中复用头像；优先展示真实账户头像，无头像或加载失败回退稳定色底首字。
 * @param props 头像所属成员及可选的说话发光状态。
 * @returns 紧邻姓名的圆形头像元素。
 */
export function ParticipantAvatar({
  participant,
  speaking = false,
}: ParticipantAvatarProps): ReactElement {
  const [failedSrc, setFailedSrc] = useState("");
  const avatarSrc = normalizeAvatarSrc(participant.avatarSrc);
  const hasAvatar = Boolean(avatarSrc && failedSrc !== avatarSrc);
  const tone = hasAvatar
    ? undefined
    : getAvatarTone(participant.userId || participant.id || participant.name);

  return (
    <span
      className="meeting-room__avatar"
      data-tone={tone}
      data-speaking={speaking || undefined}
      aria-hidden="true"
    >
      {hasAvatar ? (
        <img
          src={avatarSrc}
          alt=""
          onError={() => setFailedSrc(avatarSrc)}
        />
      ) : (
        getNameInitial(participant.name)
      )}
    </span>
  );
}
