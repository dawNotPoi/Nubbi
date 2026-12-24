import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { StageParticipant } from "../../../types";
import { orderStageParticipants } from "../MainVideoStage/stageGrid";

const DESKTOP_PAGE_SIZE = 9;
const MOBILE_PAGE_SIZE = 4;
const PROMOTION_COOLDOWN_MS = 5000;
const SPEAKER_DELAY_MS = 350;
const SPEAKER_HOLD_MS = 1500;
const NO_SPEAKERS: ReadonlySet<string> = new Set();

/** 宫格视图和顶部横向小窗的演讲者视图。 */
export type MeetingLayout = "grid" | "list";

/** 当前浏览器的舞台视图与操作，不改变成员媒体轨道或音频播放范围。 */
export type MeetingStage = {
  layout: MeetingLayout;
  participants: StageParticipant[];
  orderedParticipants: StageParticipant[];
  visibleParticipants: StageParticipant[];
  pageParticipants: StageParticipant[];
  page: number;
  pageSize: number;
  totalPages: number;
  hideNonVideo: boolean;
  canHideNonVideo: boolean;
  stripCollapsed: boolean;
  activeSpeaker?: StageParticipant;
  activeParticipantId?: string;
  expandedParticipantId?: string;
  setLayout: (layout: MeetingLayout) => void;
  setPage: (next: number) => void;
  setHideNonVideo: (next: boolean) => void;
  toggleStripCollapsed: () => void;
  expandParticipant: (participantId: string) => void;
  exitExpanded: () => void;
  focusParticipant: (participantId: string) => void;
};

type ShareView = {
  shareIds: string[];
  layout: MeetingLayout;
  focusId?: string;
};

/**
 * 过滤依据是已广播的开关状态，轨道连接期间也要保留视频席位。
 * @param participant 当前成员。
 * @returns 是否正在开镜头或共享屏幕。
 */
function hasPicture(participant: StageParticipant): boolean {
  return participant.isVideoEnabled || Boolean(participant.isScreenSharing);
}

/**
 * 持续发言才切换主屏，短暂停顿沿用原发言人，避免停顿或多人同时说话时来回抢屏。
 * @param participants 完整成员列表。
 * @param speakingIds 当前有声的成员标识。
 * @returns 仍在会中的近期发言者。
 */
function useRecentSpeaker(
  participants: StageParticipant[],
  speakingIds: ReadonlySet<string>,
): StageParticipant | undefined {
  const [recentId, setRecentId] = useState<string>();
  const candidate =
    recentId && speakingIds.has(recentId)
      ? recentId
      : participants.find((member) => speakingIds.has(member.id))?.id;

  useEffect(() => {
    if (candidate === recentId) return;
    const timer = window.setTimeout(
      () => setRecentId(candidate),
      candidate ? SPEAKER_DELAY_MS : SPEAKER_HOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [candidate, recentId]);

  return participants.find((member) => member.id === recentId);
}

/**
 * 只在成员开始发言时检查是否需要提拔。冷却结束后保留席位，直到下一次有效提拔。
 * @param participants 未过滤的全员快照。
 * @param speakingIds 当前发言集合。
 * @param pageSize 单屏席位数。
 * @param hideNonVideo 是否只显示有画面的成员。
 * @returns 包含首页末席提拔结果的完整有序成员列表。
 */
function useStageOrder(
  participants: StageParticipant[],
  speakingIds: ReadonlySet<string>,
  pageSize: number,
  hideNonVideo: boolean,
): StageParticipant[] {
  const [promotedId, setPromotedId] = useState<string>();
  const previousSpeaking = useRef(NO_SPEAKERS);
  const lockedUntil = useRef(0);
  // 先排出不受发言影响的自然顺序，再确定首页实际席位。两步分开，避免开镜头后的下一次发言挪动整页。
  const ranked = useMemo(
    () => orderStageParticipants({ participants, speakingIds: NO_SPEAKERS }),
    [participants],
  );
  const seats = usePageSeats(ranked.slice(0, pageSize));
  const promotedIndex = promotedId ? ranked.findIndex((member) => member.id === promotedId) : -1;
  const promoted = ranked[promotedIndex];
  const hasPromotion =
    promotedIndex >= pageSize &&
    !promoted.isScreenSharing &&
    (!hideNonVideo || hasPicture(promoted));
  if (promotedId && !hasPromotion) setPromotedId(undefined);

  // 被提拔者自然进入首页（例如开始共享）或离会时，立即释放末席和冷却锁。
  const ordered = hasPromotion
    ? [
        ...seats.slice(0, -1),
        promoted,
        seats[pageSize - 1],
        ...ranked.slice(pageSize, promotedIndex),
        ...ranked.slice(promotedIndex + 1),
      ]
    : ranked;

  const promoteNewSpeaker = useEffectEvent((previous: ReadonlySet<string>) => {
    if (ordered.length <= pageSize || (hasPromotion && performance.now() < lockedUntil.current)) return;
    const next = ordered.find(
      (member, index) =>
        index >= pageSize &&
        (!hideNonVideo || hasPicture(member)) &&
        speakingIds.has(member.id) &&
        !previous.has(member.id),
    );
    if (!next) return;
    lockedUntil.current = performance.now() + PROMOTION_COOLDOWN_MS;
    setPromotedId(next.id);
  });

  useEffect(() => {
    promoteNewSpeaker(previousSpeaking.current);
    previousSpeaking.current = speakingIds;
  }, [speakingIds]);

  return ordered;
}

/**
 * 排序决定谁入页，同一页成员未变时保留原来的画格，开关镜头只替换格内媒体。
 * @param members 已按优先级截取的当前页。
 * @returns 与现有席位一一对应的最新成员快照。
 */
function usePageSeats(members: StageParticipant[]): StageParticipant[] {
  const [seats, setSeats] = useState(() => members.map((member) => member.id));
  const byId = new Map(members.map((member) => [member.id, member]));
  const newShare = members.some(
    (member, index) => member.isScreenSharing && member.id !== seats[index],
  );
  const current = seats.map((id) => byId.get(id)).filter((member) => member !== undefined);
  if (newShare || seats.length !== members.length || current.length !== members.length) {
    setSeats(members.map((member) => member.id));
    return members;
  }
  return current;
}

/**
 * 管理当前会话的视图偏好、分页、自动跟随与手动聚焦。共享期间的临时选择随本次共享结束。
 * @param participants 本地及远端完整成员列表。
 * @param speakingIds 仅在发言状态变化时更新的成员集合。
 * @param options 当前设备断点。
 * @returns 会中顶栏、舞台和协作面板共享的展示状态与操作。
 */
export function useMeetingStage(
  participants: StageParticipant[],
  speakingIds: ReadonlySet<string>,
  { isMobile }: { isMobile: boolean },
): MeetingStage {
  const [preferredLayout, setPreferredLayout] = useState<MeetingLayout>("grid");
  const [focusId, setFocusId] = useState<string>();
  const [expanded, setExpanded] = useState<{ id: string; layout: MeetingLayout }>();
  const [shareView, setShareView] = useState<ShareView>();
  const [hideNonVideo, setHideNonVideo] = useState(false);
  const [page, setPage] = useState(1);
  const [stripCollapsed, setStripCollapsed] = useState(false);

  const pageSize = isMobile ? MOBILE_PAGE_SIZE : DESKTOP_PAGE_SIZE;
  const hasVideo = participants.some(hasPicture);
  const canHideNonVideo = hasVideo && participants.some((member) => !hasPicture(member));
  const filtering = hideNonVideo && canHideNonVideo;
  const orderedParticipants = useStageOrder(participants, speakingIds, pageSize, filtering);
  const visibleParticipants = filtering ? orderedParticipants.filter(hasPicture) : orderedParticipants;
  const totalPages = Math.max(1, Math.ceil(visibleParticipants.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const offset = (currentPage - 1) * pageSize;
  const pageParticipants = usePageSeats(visibleParticipants.slice(offset, offset + pageSize));
  const recentSpeaker = useRecentSpeaker(participants, speakingIds);
  const activeSpeaker = recentSpeaker && speakingIds.has(recentSpeaker.id) ? recentSpeaker : undefined;

  if (page !== currentPage) setPage(currentPage);
  if (hideNonVideo && !hasVideo) setHideNonVideo(false);

  const canFocus = participants.length > 1;
  const shares = participants.filter((member) => member.isScreenSharing);
  const sharing = shares.length > 0;
  const visibleIds = new Set(visibleParticipants.map((member) => member.id));
  if (expanded && (!canFocus || !visibleIds.has(expanded.id))) setExpanded(undefined);
  if (focusId && (!canFocus || !visibleIds.has(focusId))) setFocusId(undefined);
  if (
    shareView &&
    (!sharing ||
      shares.some((member) => !shareView.shareIds.includes(member.id)) ||
      (shareView.focusId && !visibleIds.has(shareView.focusId)))
  ) {
    setShareView(undefined);
  }

  // 新共享只接管自动跟随，不覆盖独占画面，也不改写共享前的视图偏好。
  const layout = expanded?.layout ?? (sharing ? shareView?.layout ?? "list" : preferredLayout);
  const manualId = sharing ? shareView?.focusId : focusId;
  const activeParticipant =
    (sharing && !manualId ? shares[0] : undefined) ??
    visibleParticipants.find((member) => member.id === manualId) ??
    visibleParticipants.find((member) => member.id === recentSpeaker?.id) ??
    visibleParticipants.find(hasPicture) ??
    visibleParticipants[0];

  /**
   * 切换或重选视图时解除独占，重回演讲者视图时允许自动跟随。
   * @param next 目标视图。
   * @returns 无返回值。
   */
  function selectLayout(next: MeetingLayout): void {
    setExpanded(undefined);
    if (sharing) {
      setShareView({ shareIds: shares.map((member) => member.id), layout: next });
    } else {
      setPreferredLayout(next);
      setFocusId(undefined);
    }
  }

  /**
   * 聚焦完整成员列表中的成员，必要时先解除画面过滤。点选小窗可接管当次共享。
   * @param id 目标成员标识。
   * @returns 无返回值。
   */
  function focusParticipant(id: string): void {
    if (!canFocus || !participants.some((member) => member.id === id)) return;
    if (!visibleIds.has(id)) setHideNonVideo(false);
    if (layout === "grid") {
      setExpanded(expanded?.id === id ? undefined : { id, layout });
      return;
    }
    setExpanded(undefined);
    if (sharing) {
      setShareView({ shareIds: shares.map((member) => member.id), layout, focusId: id });
    } else {
      setFocusId(id);
    }
  }

  const exitExpanded = useCallback((): void => setExpanded(undefined), []);

  return {
    layout,
    participants,
    orderedParticipants,
    visibleParticipants,
    pageParticipants,
    page: currentPage,
    pageSize,
    totalPages,
    canHideNonVideo,
    hideNonVideo,
    stripCollapsed,
    activeSpeaker,
    activeParticipantId: activeParticipant?.id,
    expandedParticipantId: expanded?.id,
    setLayout: selectLayout,
    setPage: (next) => setPage(Math.max(1, Math.min(totalPages, next))),
    setHideNonVideo: (next) => {
      if (next && !canHideNonVideo) return;
      setHideNonVideo(next);
      setPage(1);
    },
    toggleStripCollapsed: () => setStripCollapsed((collapsed) => !collapsed),
    expandParticipant: (id) => {
      if (canFocus && visibleIds.has(id)) setExpanded({ id, layout });
    },
    exitExpanded,
    focusParticipant,
  };
}
