import type { StageParticipant } from "../../../types";

/** 当前页的可用内容区、格间距、宽高比范围与单屏行列上限。 */
export type StageGridOptions = {
  count: number;
  width: number;
  height: number;
  gap: number;
  minAspect: number;
  maxAspect: number;
  maxTracks?: number;
};

/** 每行容量、行数与单格的整数像素尺寸。 */
export type StageGrid = {
  cols: number;
  rows: number;
  tileW: number;
  tileH: number;
};

/**
 * 逐列比较可容纳整页的最大画格，留给弹性换行容器居中不足一行的成员。
 * @param options 舞台内容区尺寸，不包含页码、等待提示等预留空间。
 * @returns 可用面积最大的几何方案，尚未测量或无法容纳时返回零尺寸。
 */
export function computeStageGrid({
  count,
  width,
  height,
  gap,
  minAspect,
  maxAspect,
  maxTracks = count,
}: StageGridOptions): StageGrid {
  let best: StageGrid = { cols: 0, rows: 0, tileW: 0, tileH: 0 };
  if (width <= 0 || height <= 0 || minAspect <= 0 || maxAspect < minAspect) return best;

  for (let cols = 1; cols <= count && cols <= maxTracks; cols++) {
    const rows = Math.ceil(count / cols);
    if (rows > maxTracks) continue;

    const cellW = Math.floor((width - gap * (cols - 1)) / cols);
    const cellH = Math.floor((height - gap * (rows - 1)) / rows);
    // 固定比例时，直接向下取整宽高可能越界。由大到小找到首个满足比例的整数像素对。
    const maxHeight = Math.min(cellH, Math.floor(cellW / minAspect));
    for (let tileH = maxHeight; tileH > 0; tileH--) {
      const tileW = Math.min(cellW, Math.floor(tileH * maxAspect));
      if (tileW / tileH < minAspect) continue;
      if (tileW * tileH > best.tileW * best.tileH) {
        best = { cols, rows, tileW, tileH };
      }
      break;
    }
  }
  return best;
}

type StageOrderOptions = {
  participants: readonly StageParticipant[];
  speakingIds: ReadonlySet<string>;
  promotedIds?: ReadonlySet<string>;
  shareIds?: ReadonlySet<string>;
};

/**
 * 按共享、摄像头、近期发言者、其余成员稳定分组。提供提拔名单时只认名单，避免同页开口换位。
 * @param options 原始成员、实时发言集合和可选的跨页提拔及共享集合。
 * @returns 保留各组内原始次序的完整队列，不修改输入。
 */
export function orderStageParticipants({
  participants,
  speakingIds,
  promotedIds = speakingIds,
  shareIds,
}: StageOrderOptions): StageParticipant[] {
  const shares: StageParticipant[] = [];
  const videos: StageParticipant[] = [];
  const speakers: StageParticipant[] = [];
  const others: StageParticipant[] = [];
  for (const participant of participants) {
    if (participant.isScreenSharing || shareIds?.has(participant.id)) shares.push(participant);
    else if (participant.isVideoEnabled) videos.push(participant);
    else if (promotedIds.has(participant.id)) speakers.push(participant);
    else others.push(participant);
  }
  return [...shares, ...videos, ...speakers, ...others];
}
