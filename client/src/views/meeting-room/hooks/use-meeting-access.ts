import {
  getMeetingById,
  validateMeetingAccess,
  type MeetingType,
} from "@/api/meeting";
import { authClient } from "@/lib/auth/auth-client";
import { signInWithGitHub, signInWithGoogle } from "@/lib/auth/auth-actions";
import { withSource, resolveAuthSource } from "@/utils/auth";
import { routes } from "@/utils/routes";
import { toast as message } from "@/components/ui/toast";
import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  getAccessErrorMessage,
  isMeetingEnded,
  takeRoomEntry,
} from "@/components/meeting/access";
import { meetingRequiresPassword } from "../helpers/meeting-access";
import { captureMeetingInvitation, clearMeetingInvitation, pendingMeetingInvitation } from "@/lib/meeting/pending-invitation";

export type UseMeetingAccessResult = {
  meeting: MeetingType | null;
  password: string;
  loading: boolean;
  submitting: boolean;
  meetingAccessToken: string;
  loginModalOpen: boolean;
  authLoading: boolean;
  isAuthenticated: boolean;
  setPassword: (password: string) => void;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  openLoginPage: () => void;
  signInWithGitHub: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  submitPassword: () => Promise<void>;
  rejectAccess: () => void;
  returnHome: () => void;
};

export const useMeetingAccess = (): UseMeetingAccessResult => {
  const { roomId = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user;
  const [signingIn, setSigningIn] = useState(false);
  const authLoading = isPending || signingIn;
  const userId = user?.id;
  const sessionId = session?.session.id;
  const [meeting, setMeeting] = useState<MeetingType | null>(null);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [meetingAccessToken, setMeetingAccessToken] = useState("");
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  useEffect(() => {
    if (!roomId || isPending) return;
    captureMeetingInvitation();
    let cancelled = false;

    const loadMeeting = async (): Promise<void> => {
      setLoading(true);
      setMeetingAccessToken("");
      try {
        if (!userId) {
          setLoginModalOpen(true);
          return;
        }
        const response = await getMeetingById(roomId);
        if (cancelled) return;
        const nextMeeting = response.data;
        setMeeting(nextMeeting);

        if (nextMeeting && isMeetingEnded(nextMeeting)) {
          clearMeetingInvitation(roomId);
          return;
        }
        if (!nextMeeting) {
          clearMeetingInvitation(roomId);
          message.error("会议房间不存在");
          return;
        }
        const prepared = sessionId && takeRoomEntry(roomId, sessionId);
        const inviteCode = pendingMeetingInvitation(roomId);
        if (prepared) {
          clearMeetingInvitation(roomId);
          setMeetingAccessToken(prepared);
        } else if (inviteCode || !meetingRequiresPassword(nextMeeting)) {
          const accessResponse = await validateMeetingAccess(roomId, undefined, inviteCode);
          if (cancelled) return;
          clearMeetingInvitation(roomId);
          if (
            accessResponse.data.passed &&
            accessResponse.data.accessToken
          ) {
            setMeetingAccessToken(accessResponse.data.accessToken);
          } else {
            message.error(
              getAccessErrorMessage(accessResponse.data.reason),
            );
          }
        }
      } catch {
        if (!cancelled) message.error("获取会议房间信息失败");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadMeeting();
    return () => {
      cancelled = true;
    };
  }, [roomId, userId, sessionId, isPending, location.hash]);

  if (userId && loginModalOpen) setLoginModalOpen(false);

  /** @returns 携带当前会议地址前往登录，刷新登录页后仍可回到原房间。 */
  const openLoginPage = useCallback((): void => {
    const source = resolveAuthSource(`${location.pathname}${location.search}${window.location.hash}`);
    navigate(withSource(routes.login, source));
  }, [location, navigate]);

  const rejectAccess = useCallback((): void => {
    setMeetingAccessToken("");
  }, []);

  const submitPassword = useCallback(async (): Promise<void> => {
    if (!meeting || !roomId) return;
    if (isMeetingEnded(meeting)) {
      message.warning("会议已结束");
      return;
    }
    if (!userId) {
      setLoginModalOpen(true);
      return;
    }

    setSubmitting(true);
    try {
      const response = await validateMeetingAccess(roomId, password, password ? undefined : pendingMeetingInvitation(roomId));
      clearMeetingInvitation(roomId);
      if (response.data.passed && response.data.accessToken) {
        setMeetingAccessToken(response.data.accessToken);
        message.success("密码正确，正在进入会议室");
        return;
      }
      message.error(getAccessErrorMessage(response.data.reason));
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : "验证会议密码失败",
      );
    } finally {
      setSubmitting(false);
    }
  }, [meeting, password, roomId, userId]);

  /** @returns 发起 GitHub 登录并反馈失败结果。 */
  const handleGitHubSignIn = useCallback(async (): Promise<void> => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      const result = await signInWithGitHub(window.location.href);
      if (!result.success && result.error?.code !== "OAUTH_CANCELLED") {
        message.error(result.error?.message || "GitHub 登录失败");
      }
    } finally {
      setSigningIn(false);
    }
  }, [signingIn]);

  /** @returns 发起 Google 登录并反馈失败结果。 */
  const handleGoogleSignIn = useCallback(async (): Promise<void> => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      const result = await signInWithGoogle(window.location.href);
      if (!result.success && result.error?.code !== "OAUTH_CANCELLED") {
        message.error(result.error?.message || "Google 登录失败");
      }
    } finally {
      setSigningIn(false);
    }
  }, [signingIn]);

  const returnHome = useCallback((): void => {
    navigate("/home", { replace: true });
  }, [navigate]);

  return {
    meeting,
    password,
    loading,
    submitting,
    meetingAccessToken,
    loginModalOpen,
    authLoading,
    isAuthenticated: Boolean(userId),
    setPassword,
    openLoginModal: () => setLoginModalOpen(true),
    closeLoginModal: () => setLoginModalOpen(false),
    openLoginPage,
    signInWithGitHub: handleGitHubSignIn,
    signInWithGoogle: handleGoogleSignIn,
    submitPassword,
    rejectAccess,
    returnHome,
  };
};
