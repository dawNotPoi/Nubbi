import { createContext, useContext } from "react";
import { IDLE_NOTE_DND_STATE, type NoteDndState } from "./model/noteDrag";

/** 侧栏共享当前拖拽项，树节点和回收目标读取同一个会话。 */
export const NoteDndContext = createContext<NoteDndState>(IDLE_NOTE_DND_STATE);

/**
 * @returns 拖动的笔记及不可作为移动目标的节点。
 */
export const useNoteDndState = (): NoteDndState => useContext(NoteDndContext);
