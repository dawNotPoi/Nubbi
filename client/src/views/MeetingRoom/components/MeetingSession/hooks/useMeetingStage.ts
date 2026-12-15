import { useCallback, useState } from "react";
import type { StageParticipant } from "../../../types";

/** 宫格布局铺满网格，列表布局为左侧主大屏加右侧垂直队列。 */
export type MeetingLayout = "grid" | "list";

/** 仅作用于当前浏览器的舞台画面状态，不修改任何成员媒体轨道。 */
export type MeetingStage = {
  layout: MeetingLayout;
  participants: StageParticipant[];
  isAudioOnly: boolean;
  activeParticipantId?: string;
  expandedParticipantId?: string;
  focusedParticipantId?: string;
  followingScreenShare: boolean;
  setLayout: (layout: MeetingLayout) => void;
  activateGridTile: (participantId: string) => void;
  activateListQueueTile: (participantId: string) => void;
  activateListMainTile: (participantId: string) => void;
  exitExpanded: () => void;
  focusParticipant: (participantId: string) => void;
};

/**
 * 管理会中舞台布局、纯语音判定、屏幕共享自动跟随与左键单击聚焦/独占放大状态。
 * @param participants 完整参会成员列表，包含本地成员和未开视频成员。
 * @returns 派生后的舞台展示状态及布局/焦点交互动作。
 */
export function useMeetingStage(
  participants: StageParticipant[],
): MeetingStage {
  const [preferredLayout, setPreferredLayout] =
    useState<MeetingLayout>("grid");
  const [focusedParticipantId, setFocusedParticipantId] = useState<string>();
  const [expandedParticipantId, setExpandedParticipantId] = useState<string>();
  const [dismissedSharingIds, setDismissedSharingIds] = useState<string[]>([]);
  const [seenSharingIds, setSeenSharingIds] = useState<string[]>([]);

  const isAudioOnly =
    participants.length > 0 &&
    !participants.some(
      (member) => member.isVideoEnabled || member.isScreenSharing,
    );
  const canSwitchFocus = !isAudioOnly && participants.length > 1;

  const hasValidExpanded = Boolean(
    canSwitchFocus &&
      expandedParticipantId &&
      participants.some((member) => member.id === expandedParticipantId),
  );
  const hasValidFocused = Boolean(
    canSwitchFocus &&
      focusedParticipantId &&
      participants.some((member) => member.id === focusedParticipantId),
  );

  // 成员离会或退回单人/纯语音态时，及时清理失效的聚焦与独占状态。
  if (expandedParticipantId && !hasValidExpanded) {
    setExpandedParticipantId(undefined);
  }
  if (focusedParticipantId && !hasValidFocused) {
    setFocusedParticipantId(undefined);
  }

  // 停止共享后移出本周期忽略名单，下次重新开启共享仍可自动切入列表布局。
  const stillSharingDismissed = dismissedSharingIds.filter((id) =>
    participants.some((member) => member.id === id && member.isScreenSharing),
  );
  if (stillSharingDismissed.length !== dismissedSharingIds.length) {
    setDismissedSharingIds(stillSharingDismissed);
  }

  const currentSharingIds = participants
    .filter((member) => member.isScreenSharing)
    .map((member) => member.id);
  const seenChanged =
    currentSharingIds.length !== seenSharingIds.length ||
    currentSharingIds.some((id, index) => seenSharingIds[index] !== id);
  const hasNewSharing = currentSharingIds.some(
    (id) =>
      !seenSharingIds.includes(id) && !stillSharingDismissed.includes(id),
  );
  const shouldAutoFocusNewShare = Boolean(
    seenChanged && hasNewSharing && !hasValidExpanded,
  );

  if (seenChanged) {
    setSeenSharingIds(currentSharingIds);
    if (shouldAutoFocusNewShare && focusedParticipantId) {
      setFocusedParticipantId(undefined);
    }
  }

  const effectiveExpandedId = hasValidExpanded
    ? expandedParticipantId
    : undefined;
  const effectiveFocusedId =
    hasValidFocused && !shouldAutoFocusNewShare
      ? focusedParticipantId
      : undefined;

  const sharingParticipant = participants.find(
    (member) =>
      member.isScreenSharing && !stillSharingDismissed.includes(member.id),
  );
  const focusedParticipant = participants.find(
    (member) => member.id === effectiveFocusedId,
  );
  const activeParticipant =
    focusedParticipant ||
    sharingParticipant ||
    participants.find((member) => member.isVideoEnabled) ||
    participants[0];

  const followingScreenShare = Boolean(sharingParticipant);
  const layout: MeetingLayout = followingScreenShare ? "list" : preferredLayout;

  const setLayout = useCallback(
    (nextLayout: MeetingLayout): void => {
      setPreferredLayout(nextLayout);
      setExpandedParticipantId(undefined);
      if (nextLayout === "grid") {
        setDismissedSharingIds(
          participants
            .filter((member) => member.isScreenSharing)
            .map((member) => member.id),
        );
      } else {
        setDismissedSharingIds([]);
      }
    },
    [participants],
  );

  const activateGridTile = useCallback(
    (participantId: string): void => {
      if (
        !canSwitchFocus ||
        !participants.some((member) => member.id === participantId)
      ) {
        return;
      }
      setExpandedParticipantId((current) =>
        current === participantId ? undefined : participantId,
      );
    },
    [canSwitchFocus, participants],
  );

  const activateListQueueTile = useCallback(
    (participantId: string): void => {
      if (
        !canSwitchFocus ||
        !participants.some((member) => member.id === participantId)
      ) {
        return;
      }
      setFocusedParticipantId(participantId);
      setExpandedParticipantId(undefined);
    },
    [canSwitchFocus, participants],
  );

  const activateListMainTile = useCallback(
    (participantId: string): void => {
      if (
        !canSwitchFocus ||
        !participants.some((member) => member.id === participantId)
      ) {
        return;
      }
      setExpandedParticipantId((current) =>
        current === participantId ? undefined : participantId,
      );
    },
    [canSwitchFocus, participants],
  );

  const exitExpanded = useCallback((): void => {
    setExpandedParticipantId(undefined);
  }, []);

  const focusParticipant = useCallback(
    (participantId: string): void => {
      if (
        !canSwitchFocus ||
        !participants.some((member) => member.id === participantId)
      ) {
        return;
      }
      if (layout === "grid") {
        setExpandedParticipantId((current) =>
          current === participantId ? undefined : participantId,
        );
        return;
      }
      setFocusedParticipantId(participantId);
      setExpandedParticipantId(undefined);
    },
    [canSwitchFocus, layout, participants],
  );

  return {
    layout,
    participants,
    isAudioOnly,
    activeParticipantId: activeParticipant?.id,
    expandedParticipantId: effectiveExpandedId,
    focusedParticipantId: effectiveFocusedId,
    followingScreenShare,
    setLayout,
    activateGridTile,
    activateListQueueTile,
    activateListMainTile,
    exitExpanded,
    focusParticipant,
  };
}
