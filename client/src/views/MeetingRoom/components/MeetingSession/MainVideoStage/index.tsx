import { Button } from "@/components/ui/button";
import { ChevronDown, Minimize2, Users } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from "react";
import type { MeetingStage } from "../hooks/useMeetingStage";
import type { DerivedConnectionStatus } from "../model/connectionStatus";
import { ConnectionFloatingCapsule } from "./ConnectionFloatingCapsule";
import { ParticipantTile } from "./ParticipantTile";
import { StageArrows } from "./StageArrows";
import { computeStageGrid } from "./stageGrid";
import { TopFilmstrip } from "./TopFilmstrip";
import "./style.css";

type MainVideoStageProps = {
  isMobile: boolean;
  stage: MeetingStage;
  speakingIds: ReadonlySet<string>;
  connectionCapsule: DerivedConnectionStatus["capsule"];
  onRetryConnection: () => void;
};

/**
 * 在同一舞台内切换单人、独占、演讲者和分页宫格，画面挂载范围与音频播放解耦。
 * @param props 端侧断点、舞台展示状态、发言集合与低频的重连提示及操作。
 * @returns 可按实际剩余空间重排的舞台。
 */
export default function MainVideoStage({
  isMobile,
  stage,
  speakingIds,
  connectionCapsule,
  onRetryConnection,
}: MainVideoStageProps): ReactElement {
  const { participants, pageParticipants, expandedParticipantId, exitExpanded } = stage;
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0, gap: 0 });
  const [showSelfSharePreview, setShowSelfSharePreview] = useState(false);
  const single = participants.length === 1;
  const solo = single || Boolean(expandedParticipantId);
  const gallery = !solo && stage.layout === "grid";
  const paged = gallery && stage.totalPages > 1;
  const mainId = expandedParticipantId ?? stage.activeParticipantId;
  const main = stage.visibleParticipants.find((member) => member.id === mainId);
  const queue =
    !solo && !gallery
      ? stage.visibleParticipants.filter((member) => member.id !== mainId)
      : [];
  const speakerName = stage.activeSpeaker?.name;
  const selfSharePreview =
    main?.isLocal && main.isScreenSharing
      ? {
          shown: showSelfSharePreview,
          toggle: () => setShowSelfSharePreview((shown) => !shown),
        }
      : undefined;

  if (
    showSelfSharePreview &&
    !participants.some((member) => member.isLocal && member.isScreenSharing)
  ) {
    setShowSelfSharePreview(false);
  }

  useLayoutEffect(() => {
    const viewportElement = viewportRef.current;
    if (!viewportElement) return;
    const observer = new ResizeObserver(([entry]) => {
      // 使用内容区而非窗口尺寸，侧栏、页码和移动端安全区都已从中扣除。
      const { width, height } = entry.contentRect;
      const gap = parseFloat(getComputedStyle(viewportElement).rowGap);
      setViewport({ width, height, gap });
    });
    observer.observe(viewportElement);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!expandedParticipantId) return;
    /**
     * 在独占放大态按下 Esc 退回原布局，不抢占输入框或浮层弹框的 Esc 行为。
     * @param event 浏览器键盘事件。
     * @returns 无返回值。
     */
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"], [data-popup-open]',
        )
      ) return;
      exitExpanded();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [exitExpanded, expandedParticipantId]);

  const count = pageParticipants.length;
  const grid = computeStageGrid({
    ...viewport,
    count: gallery ? count : 0,
    minAspect: count === 1 ? 16 / 9 : isMobile && count >= 3 ? 3 / 4 : 4 / 3,
    maxAspect: 16 / 9,
    maxTracks: isMobile ? 2 : 3,
  });

  return (
    <section className="meeting-room__stage" aria-label="视频舞台">
      {connectionCapsule && (
        <div className="meeting-room__stage-overlays">
          <ConnectionFloatingCapsule capsule={connectionCapsule} onRetry={onRetryConnection} />
        </div>
      )}
      <div
        ref={viewportRef}
        className="meeting-room__stage-viewport"
        data-paged={paged || undefined}
        data-grid-rows={paged ? grid.rows : undefined}
        data-single={single || undefined}
        data-expanded={Boolean(expandedParticipantId) || undefined}
      >
        {expandedParticipantId && (
          <Button
            variant="ghost"
            size={null}
            pressable
            className="meeting-room__stage-action meeting-room__restore-view"
            aria-keyshortcuts="Escape"
            onClick={exitExpanded}
          >
            <Minimize2 size={14} aria-hidden="true" />
            还原视图
            <kbd aria-hidden="true">Esc</kbd>
          </Button>
        )}
        {!main ? (
          <div className="meeting-room__stage-empty">
            <Users size={28} aria-hidden="true" />
            <p>等待其他成员加入</p>
          </div>
        ) : solo ? (
          <div className="meeting-room__solo-frame">
            <ul className="meeting-room__solo-stage" aria-label="主画面">
              <ParticipantTile
                key={main.id}
                participant={main}
                isSpeaking={speakingIds.has(main.id)}
                variant="solo"
                selfSharePreview={selfSharePreview}
                onActivate={single ? undefined : exitExpanded}
                activateLabel={`退出 ${main.name} 的放大画面`}
              />
            </ul>
            {single && !main.isVideoEnabled && !main.isScreenSharing && (
              <p className="meeting-room__waiting">等待其他成员加入</p>
            )}
          </div>
        ) : gallery ? (
          <>
            <ul
              className="meeting-room__gallery"
              style={{ width: grid.cols * grid.tileW + Math.max(0, grid.cols - 1) * viewport.gap }}
              aria-label="成员画面"
            >
              {grid.tileW > 0 && pageParticipants.map((participant) => (
                <ParticipantTile
                  key={participant.id}
                  participant={participant}
                  isSpeaking={speakingIds.has(participant.id)}
                  variant="grid"
                  style={{ width: grid.tileW, height: grid.tileH }}
                  onActivate={() => stage.expandParticipant(participant.id)}
                  activateLabel={`将 ${participant.name} 放大到整个舞台`}
                />
              ))}
            </ul>
            {paged && (
              <>
                <StageArrows
                  onPrevious={stage.page > 1 ? () => stage.setPage(stage.page - 1) : undefined}
                  onNext={stage.page < stage.totalPages ? () => stage.setPage(stage.page + 1) : undefined}
                />
                <span className="meeting-room__page-count" role="status">
                  第 {stage.page} / {stage.totalPages} 页
                </span>
              </>
            )}
          </>
        ) : (
          <div className="meeting-room__list-layout">
            {queue.length > 0 && (stage.stripCollapsed ? (
              <Button
                variant="ghost"
                size={null}
                pressable
                className="meeting-room__stage-action meeting-room__expand-strip"
                aria-expanded={false}
                onClick={stage.toggleStripCollapsed}
              >
                <ChevronDown size={16} aria-hidden="true" />
                {speakerName && (
                  <span className="meeting-room__strip-speaker" title={speakerName}>
                    正在发言：{speakerName}
                  </span>
                )}
                <span>{speakerName && " · "}展开小窗 ({queue.length})</span>
              </Button>
            ) : (
              <TopFilmstrip
                participants={queue}
                speakingIds={speakingIds}
                onSelect={stage.focusParticipant}
                onCollapse={stage.toggleStripCollapsed}
              />
            ))}
            <ul className="meeting-room__list-main" aria-label="主画面">
              <ParticipantTile
                key={main.id}
                participant={main}
                isSpeaking={speakingIds.has(main.id)}
                variant="list-main"
                selfSharePreview={selfSharePreview}
                onActivate={() => stage.expandParticipant(main.id)}
                activateLabel={`将 ${main.name} 放大到整个舞台`}
              />
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
