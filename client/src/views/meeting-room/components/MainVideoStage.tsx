import { Button } from "@/components/ui/button";
import { Eye, Monitor, PinOff, Users } from "lucide-react";
import type { CSSProperties, ReactElement } from "react";
import type { MeetingStage } from "../hooks/use-meeting-stage";
import ParticipantTile from "./ParticipantTile";

type MainVideoStageProps = {
  stage: MeetingStage;
  speakingIds: ReadonlySet<string>;
};

type StageContextProps = {
  stage: MeetingStage;
  pinnedName?: string;
};

/** @param props 有实际操作或共享提示的舞台状态。@returns 舞台顶部的按需状态胶囊。 */
function StageContext({ stage, pinnedName }: StageContextProps): ReactElement | null {
  const pinnedId = stage.pinnedParticipantId;
  if (!pinnedId && !stage.followingScreenShare && !stage.isSelfHidden) return null;

  return (
    <div className="meeting-room__stage-context">
      {pinnedId && (
        <Button variant="outline" size="xs" pressable className="meeting-room__stage-pill"
          onClick={() => stage.togglePin(pinnedId)}>
          <PinOff aria-hidden="true" />
          <span className="meeting-room__participant-name">已固定 {pinnedName || "成员"}</span>
          <span className="meeting-room__unpin-label">· 取消固定</span>
        </Button>
      )}
      {stage.followingScreenShare && (
        <span className="meeting-room__stage-pill" role="status">
          <Monitor size={14} aria-hidden="true" />正在跟随屏幕共享
        </span>
      )}
      {stage.isSelfHidden && (
        <Button variant="outline" size="xs" pressable className="meeting-room__stage-pill" onClick={stage.toggleSelfPreview}>
          <Eye aria-hidden="true" />显示自己
        </Button>
      )}
    </div>
  );
}

/**
 * 用可见成员组织宫格或演示画面，所有音轨仍由会议页统一播放。
 * @param props 画面布局与当前发言成员。
 * @returns 自适应舞台和必要的固定、共享或空态提示。
 */
export default function MainVideoStage({ stage, speakingIds }: MainVideoStageProps): ReactElement {
  const { visibleParticipants, activeParticipantId, pinnedParticipantId } = stage;
  const active = visibleParticipants.find((participant) => participant.id === activeParticipantId);
  const count = visibleParticipants.length;
  const presentation = stage.layout === "presentation" && active && count > 1;
  const columns = count <= 1 ? 1 : Math.min(4, Math.ceil(Math.sqrt(count)));
  const gridSize = {
    "--meeting-grid-columns": columns,
    "--meeting-grid-rows": Math.ceil(count / columns),
  } as CSSProperties;

  /**
   * 渲染单个舞台画框，缩略条画框额外支持点击整卡切换主画面焦点。
   * @param participant 当前画框对应成员。
   * @param isFilmstrip 是否处于演示视图右侧缩略条。
   * @returns 携带固定、说话与焦点切换状态的画框。
   */
  function renderTile(participant: MeetingStage["visibleParticipants"][number], isFilmstrip = false): ReactElement {
    return (
      <ParticipantTile key={participant.id} participant={participant}
        isPinned={participant.id === pinnedParticipantId}
        isSpeaking={speakingIds.has(participant.id)}
        isFilmstrip={isFilmstrip}
        onActivate={isFilmstrip ? () => stage.togglePin(participant.id) : undefined}
        onTogglePin={stage.togglePin} />
    );
  }

  if (!count) {
    return (
      <section className="meeting-room__stage" aria-label="视频舞台">
        <div className="meeting-room__stage-empty">
          <Users size={28} aria-hidden="true" />
          <p>等待其他成员加入</p>
          {stage.isSelfHidden && (
            <Button variant="outline" size="sm" pressable onClick={stage.toggleSelfPreview}>
              <Eye aria-hidden="true" />显示自己
            </Button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="meeting-room__stage" aria-label="视频舞台">
      <StageContext stage={stage} pinnedName={pinnedParticipantId ? active?.name : undefined} />
      <div className="meeting-room__stage-viewport">
        {presentation ? (
          <div className="meeting-room__presentation">
            <ul className="meeting-room__presentation-main" aria-label="演示主画面">{renderTile(active)}</ul>
            <ul className="meeting-room__filmstrip" aria-label="其他成员画面">
              {visibleParticipants
                .filter((participant) => participant.id !== active.id)
                .map((participant) => renderTile(participant, true))}
            </ul>
          </div>
        ) : (
          <ul className="meeting-room__gallery" data-solo={count === 1} data-dense={count > 4}
            style={gridSize} aria-label="成员画面">
            {visibleParticipants.map((participant) => renderTile(participant))}
          </ul>
        )}
      </div>
    </section>
  );
}
