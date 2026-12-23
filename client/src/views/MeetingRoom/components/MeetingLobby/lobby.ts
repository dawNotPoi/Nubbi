import { Mic, MicOff, Video, VideoOff } from "lucide-react";
import type { ReactElement } from "react";
import type { LocalMedia } from "../../hooks/useLocalMedia";
import type { StageParticipant } from "../../types";

type LobbyUser = Pick<StageParticipant, "name" | "avatarSrc" | "userId">;

/** 两端共用同一份采集状态与入会操作，视图只决定控件布局。 */
export type LobbyViewProps = {
  title: string;
  user?: LobbyUser;
  media: LocalMedia;
  preview: ReactElement;
  pending: boolean;
  onJoin: () => void;
  onSkipPending: () => void;
};

/** 取景框、设备选择与权限反馈始终按麦克风、摄像头的顺序呈现。 */
export const LOBBY_DEVICES = [
  { kind: "audio", name: "麦克风", Icon: Mic, OffIcon: MicOff },
  { kind: "video", name: "摄像头", Icon: Video, OffIcon: VideoOff },
] as const;

const AVATAR_TONES = ["blue", "teal", "slate", "violet"] as const;

type LobbyAvatar = {
  src: string;
  initial: string;
  tone: (typeof AVATAR_TONES)[number];
};

/**
 * 沿用会中头像的账号配色顺序，默认图片和加载失败的图片都回退到姓名首字。
 * @param user 当前登录账号的公开资料。
 * @returns 可用头像及首字回退信息，缺少姓名时返回空值以显示关镜头图标。
 */
export function getLobbyAvatar(user?: LobbyUser): LobbyAvatar | null {
  const name = user?.name?.trim();
  if (!name) return null;

  const src = user?.avatarSrc?.trim() ?? "";
  const seed = user?.userId || name;
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return {
    src: /\/default\.jpg(?:[?#]|$)/i.test(src) ? "" : src,
    initial: Array.from(name)[0].toUpperCase(),
    tone: AVATAR_TONES[hash % AVATAR_TONES.length],
  };
}
