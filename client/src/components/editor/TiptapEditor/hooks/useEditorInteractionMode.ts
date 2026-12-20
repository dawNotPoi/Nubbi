import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  EDITOR_MEDIA_QUERIES,
  TOUCH_MAX_WIDTH,
  resolveInteractionMode,
  type EditorMode,
  type InteractionMode,
} from "../model/interactionMode";

/**
 * 仅在自动模式监听媒体能力，显式切换不影响文档与插件的生命周期。
 * @param requested 宿主指定的交互方式。
 * @returns 当前应挂载的编辑交互层。
 */
export function useEditorInteractionMode(requested: InteractionMode = "auto"): EditorMode {
  const media = useMemo(() => {
    if (requested !== "auto" || typeof window === "undefined" || !window.matchMedia) return null;
    return {
      narrow: window.matchMedia(EDITOR_MEDIA_QUERIES.narrow),
      coarse: window.matchMedia(EDITOR_MEDIA_QUERIES.coarse),
      noHover: window.matchMedia(EDITOR_MEDIA_QUERIES.noHover),
    };
  }, [requested]);

  /**
   * 只订阅当前判定所需的输入特征，切换为显式模式时释放旧订阅。
   * @param notify 通知 React 重新读取当前模式。
   * @returns 对应的取消订阅方法。
   */
  const subscribe = useCallback(
    (notify: () => void) => {
      if (requested !== "auto") return () => {};
      if (!media) {
        window.addEventListener("resize", notify);
        return () => window.removeEventListener("resize", notify);
      }
      const queries = Object.values(media);
      for (const query of queries) query.addEventListener("change", notify);
      return () => {
        for (const query of queries) query.removeEventListener("change", notify);
      };
    },
    [media, requested],
  );

  return useSyncExternalStore(
    subscribe,
    () =>
      resolveInteractionMode(requested, {
        narrow:
          media?.narrow.matches ?? (requested === "auto" && window.innerWidth <= TOUCH_MAX_WIDTH),
        coarse: media?.coarse.matches ?? false,
        noHover: media?.noHover.matches ?? false,
      }),
    () => (requested === "touch" ? "touch" : "desktop"),
  );
}
