import { Button } from "@/components/ui/button";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import type { StageParticipant } from "../../types";

type RemoteAudioProps = { participants: StageParticipant[] };

/**
 * 断开已移除成员的音频播放器媒体源并停止播放。
 * @param player 目标音频元素。
 * @returns 无返回值。
 */
function releasePlayer(player: HTMLAudioElement): void {
  player.pause();
  player.srcObject = null;
}

/**
 * 独立播放每位远端成员的音轨，与视频画面选择和摄像头开关解耦。
 * @param props 房间内全部参会成员列表。
 * @returns 自动播放受阻时展示的声音恢复条，正常播放时返回空节点。
 */
export function RemoteAudio({ participants }: RemoteAudioProps): ReactElement {
  const players = useRef(new Map<string, HTMLAudioElement>());
  const [blocked, setBlocked] = useState(false);
  const playbackAttempt = useRef<symbol | null>(null);

  const playAll = useCallback(async (): Promise<void> => {
    const attempt = Symbol();
    playbackAttempt.current = attempt;
    const results = await Promise.all(
      Array.from(players.current, async ([id, player]) => {
        const stream = player.srcObject;
        if (!(stream instanceof MediaStream) || !stream.getAudioTracks().length) {
          return true;
        }
        try {
          await player.play();
          return true;
        } catch {
          return players.current.get(id) !== player;
        }
      }),
    );
    if (attempt === playbackAttempt.current) setBlocked(results.includes(false));
  }, []);

  useEffect(() => {
    const active = new Set<string>();
    for (const participant of participants) {
      if (participant.isLocal || !participant.stream) continue;
      active.add(participant.id);
      let player = players.current.get(participant.id);
      if (!player) {
        player = new Audio();
        players.current.set(participant.id, player);
      }
      player.muted = !participant.isAudioEnabled;
      if (player.srcObject !== participant.stream) {
        player.srcObject = participant.stream;
      }
    }
    for (const [id, player] of players.current) {
      if (active.has(id)) continue;
      releasePlayer(player);
      players.current.delete(id);
    }
    void playAll();
  }, [participants, playAll]);

  useEffect(() => {
    const ownedPlayers = players.current;
    return () => {
      playbackAttempt.current = null;
      ownedPlayers.forEach(releasePlayer);
      ownedPlayers.clear();
    };
  }, []);

  return blocked ? (
    <div
      role="status"
      className="flex flex-wrap items-center gap-2 bg-[var(--signal-warning-bg)] px-4 py-2 text-sm text-[var(--signal-warning-text)]"
    >
      浏览器暂未允许播放会议声音。
      <Button
        variant="outline"
        className="min-h-11 md:min-h-8"
        onClick={playAll}
      >
        开启会议声音
      </Button>
    </div>
  ) : (
    <></>
  );
}
