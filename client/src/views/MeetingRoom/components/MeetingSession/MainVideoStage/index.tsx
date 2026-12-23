import { Button } from "@/components/ui/button";
import { Minimize2, Users } from "lucide-react";
import { useEffect, type CSSProperties, type ReactElement } from "react";
import type { MeetingStage } from "../hooks/useMeetingStage";
import type { DerivedConnectionStatus } from "../model/connectionStatus";
import { AudioAvatarStage } from "./AudioAvatarStage";
import { ConnectionFloatingCapsule } from "./ConnectionFloatingCapsule";
import { ParticipantTile } from "./ParticipantTile";
import "./style.css";

type MainVideoStageProps = {
  stage: MeetingStage;
  speakingIds: ReadonlySet<string>;
  connectionCapsule: DerivedConnectionStatus["capsule"];
  onRetryConnection: () => void;
};

/**
 * 聚合并导出视频舞台组件：按全员无视频、单人/独占满铺、列表布局与宫格布局渲染舞台，并处理 Esc 退出放大。
 * @param props 舞台派生状态、发言成员集合、悬浮掉线胶囊数据及重连回调。
 * @returns 自适应视频舞台与悬浮掉线提示层。
 */
export default function MainVideoStage({
  stage,
  speakingIds,
  connectionCapsule,
  onRetryConnection,
}: MainVideoStageProps): ReactElement {
  const { participants, activeParticipantId, expandedParticipantId, exitExpanded } = stage;
  const count = participants.length;
  const expandedParticipant = expandedParticipantId
    ? participants.find((participant) => participant.id === expandedParticipantId)
    : undefined;
  const activeParticipant =
    participants.find((participant) => participant.id === activeParticipantId) ?? participants[0];

  useEffect(() => {
    if (!expandedParticipantId) return;
    /**
     * 在独占放大态按下 Esc 退回原布局，不抢占输入框或浮层弹框的 Esc 行为。
     * @param event 浏览器键盘事件。
     * @returns 无返回值。
     */
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"], [data-popup-open]',
        )
      ) {
        return;
      }
      exitExpanded();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [exitExpanded, expandedParticipantId]);

  const columns = count <= 1 ? 1 : Math.min(4, Math.ceil(Math.sqrt(count)));
  const gridSize = {
    "--meeting-grid-columns": columns,
    "--meeting-grid-rows": Math.ceil(count / columns),
  } as CSSProperties;

  if (!count) {
    return (
      <section className="meeting-room__stage" aria-label="视频舞台">
        {connectionCapsule && (
          <div className="meeting-room__stage-overlays">
            <ConnectionFloatingCapsule capsule={connectionCapsule} onRetry={onRetryConnection} />
          </div>
        )}
        <div className="meeting-room__stage-empty">
          <Users size={28} aria-hidden="true" />
          <p>等待其他成员加入</p>
        </div>
      </section>
    );
  }

  const soloParticipant = count === 1 ? participants[0] : expandedParticipant;
  const canRestore = count > 1 && Boolean(expandedParticipant);

  return (
    <section className="meeting-room__stage" aria-label="视频舞台">
      {connectionCapsule && (
        <div className="meeting-room__stage-overlays">
          <ConnectionFloatingCapsule capsule={connectionCapsule} onRetry={onRetryConnection} />
        </div>
      )}
      <div className="meeting-room__stage-viewport">
        {canRestore && (
          <Button
            variant="ghost"
            size={null}
            className="meeting-room__restore-view"
            aria-label="退出放大画面"
            aria-keyshortcuts="Escape"
            onClick={exitExpanded}
          >
            <Minimize2 size={13} aria-hidden="true" />
            还原视图
            <kbd aria-hidden="true">Esc</kbd>
          </Button>
        )}
        {stage.isAudioOnly ? (
          <AudioAvatarStage participants={participants} speakingIds={speakingIds} />
        ) : soloParticipant ? (
          <ul className="meeting-room__solo-stage" aria-label="主画面">
            <ParticipantTile
              participant={soloParticipant}
              isSpeaking={speakingIds.has(soloParticipant.id)}
              variant="solo"
              onActivate={canRestore ? exitExpanded : undefined}
              activateLabel={canRestore ? `退出 ${soloParticipant.name} 的放大画面` : undefined}
            />
          </ul>
        ) : stage.layout === "list" && activeParticipant ? (
          <div className="meeting-room__list-layout">
            <ul className="meeting-room__list-main" aria-label="主画面">
              <ParticipantTile
                participant={activeParticipant}
                isSpeaking={speakingIds.has(activeParticipant.id)}
                variant="list-main"
                onActivate={() => stage.activateListMainTile(activeParticipant.id)}
                activateLabel={`将 ${activeParticipant.name} 放大到整个舞台`}
              />
            </ul>
            <ul className="meeting-room__filmstrip" aria-label="其他成员画面">
              {participants
                .filter((participant) => participant.id !== activeParticipant.id)
                .map((participant) => (
                  <ParticipantTile
                    key={participant.id}
                    participant={participant}
                    isSpeaking={speakingIds.has(participant.id)}
                    variant="filmstrip"
                    onActivate={() => stage.activateListQueueTile(participant.id)}
                    activateLabel={`将 ${participant.name} 切换到主画面`}
                  />
                ))}
            </ul>
          </div>
        ) : (
          <ul
            className="meeting-room__gallery"
            data-dense={count > 4 || undefined}
            style={gridSize}
            aria-label="成员画面"
          >
            {participants.map((participant) => (
              <ParticipantTile
                key={participant.id}
                participant={participant}
                isSpeaking={speakingIds.has(participant.id)}
                variant="grid"
                onActivate={() => stage.activateGridTile(participant.id)}
                activateLabel={`将 ${participant.name} 放大到整个舞台`}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
