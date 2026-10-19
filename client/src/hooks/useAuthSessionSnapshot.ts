import { useSyncExternalStore } from "react";
import {
  getAuthSessionSnapshot,
  subscribeAuthSession,
} from "@/lib/auth/session-coordinator";
import type { AuthSessionSnapshot } from "@/lib/auth/types";

/** @returns React 可订阅的浏览器唯一 UI 会话快照。 */
export const useAuthSessionSnapshot = (): AuthSessionSnapshot =>
  useSyncExternalStore(
    subscribeAuthSession,
    getAuthSessionSnapshot,
    getAuthSessionSnapshot,
  );
