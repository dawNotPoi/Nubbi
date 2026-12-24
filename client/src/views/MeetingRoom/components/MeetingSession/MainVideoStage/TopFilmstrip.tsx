import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import type { StageParticipant } from "../../../types";
import { ParticipantTile } from "./ParticipantTile";

type TopFilmstripProps = {
  participants: StageParticipant[];
  speakingIds: ReadonlySet<string>;
  onSelect: (id: string) => void;
  onCollapse: () => void;
};

/**
 * 桌面单排小窗随侧栏开合重测两端边界，翻页箭头与收起键置于滚动条外侧避免遮挡画格；触屏直接横滑切换。
 * @param props 主画面以外的可见成员、发言集合与点选、收起动作。
 * @returns 可滚动的顶部小窗条、外置翻页箭头与收起按钮。
 */
export function TopFilmstrip({
  participants,
  speakingIds,
  onSelect,
  onCollapse,
}: TopFilmstripProps): ReactElement {
  const stripRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ previous: false, next: false });
  const overflowing = edges.previous || edges.next;

  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    /**
     * 保留一像素舍入容差，避免高倍缩放后在滚动终点反复出现可用箭头。
     * @returns 无返回值。
     */
    function measure(): void {
      if (!strip) return;
      const previous = strip.scrollLeft > 1;
      const next = strip.scrollWidth - strip.clientWidth - strip.scrollLeft > 1;
      setEdges((current) =>
        current.previous === previous && current.next === next ? current : { previous, next },
      );
    }

    const observer = new ResizeObserver(measure);
    observer.observe(strip);
    measure();
    strip.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      strip.removeEventListener("scroll", measure);
    };
  }, [participants.length]);

  /**
   * 翻动一屏，平滑滚动与减少动效偏好由样式统一控制。
   * @param direction 向左或向右。
   * @returns 无返回值。
   */
  function scroll(direction: -1 | 1): void {
    const strip = stripRef.current;
    if (strip) strip.scrollBy({ left: direction * strip.clientWidth });
  }

  return (
    <div className="meeting-room__strip-bar" data-overflowing={overflowing || undefined}>
      {overflowing && (
        <Button
          variant="ghost"
          size={null}
          pressable
          className="meeting-room__strip-btn meeting-room__strip-arrow"
          data-direction="previous"
          aria-label="上一组小窗"
          title="上一组小窗"
          disabled={!edges.previous}
          onClick={() => scroll(-1)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </Button>
      )}
      <ul
        ref={stripRef}
        className="meeting-room__filmstrip"
        data-overflow-start={edges.previous || undefined}
        data-overflow-end={edges.next || undefined}
        aria-label="其他成员画面"
      >
        {participants.map((participant) => (
          <ParticipantTile
            key={participant.id}
            participant={participant}
            isSpeaking={speakingIds.has(participant.id)}
            variant="filmstrip"
            onActivate={() => onSelect(participant.id)}
            activateLabel={`将 ${participant.name} 切换到主画面`}
          />
        ))}
      </ul>
      <div className="meeting-room__strip-actions">
        {overflowing && (
          <Button
            variant="ghost"
            size={null}
            pressable
            className="meeting-room__strip-btn meeting-room__strip-arrow"
            data-direction="next"
            aria-label="下一组小窗"
            title="下一组小窗"
            disabled={!edges.next}
            onClick={() => scroll(1)}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </Button>
        )}
        <Button
          variant="ghost"
          size={null}
          pressable
          className="meeting-room__strip-btn meeting-room__collapse-strip"
          aria-label="收起小窗"
          title="收起小窗"
          aria-expanded
          onClick={onCollapse}
        >
          <ChevronUp size={16} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
