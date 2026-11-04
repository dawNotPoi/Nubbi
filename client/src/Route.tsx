import { ProtectedRoute, PublicOnlyRoute } from "@/components/routing/auth-guards";
import { RouteContent } from "@/components/routing/route-content";
import { routes } from "@/utils/routes";
import { lazy, type ReactElement } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

const UserLayout = lazy(() => import("@/components/layout/user-layout"));
const Note = lazy(() => import("./views/note"));
const FileManager = lazy(() => import("./views/file-manage"));
const Home = lazy(() => import("./views/home"));
const MeetingAccessGuard = lazy(() => import("./views/meeting-room/MeetingAccessGuard"));
const Meetings = lazy(() => import("./views/meetings"));
const NoteLibrary = lazy(() => import("./views/note-library"));
const NoteTrash = lazy(() => import("./views/note-trash"));
const LoginPage = lazy(() => import("./views/login").then(module => ({ default: module.LoginPage })));
const ResetPasswordPage = lazy(() => import("./views/login/reset-password").then(module => ({ default: module.ResetPasswordPage })));

/** @returns 包含统一认证守卫的客户端路由树。 */
export const RouteWrapper = (): ReactElement => {
  return (
    <BrowserRouter>
      <div className="App mx-auto overflow-hidden">
        <RouteContent>
          <Routes>
            <Route path="/" element={<Navigate to={routes.home} replace />} />
            <Route
              path={routes.login}
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/meeting/:roomId" element={<MeetingAccessGuard />} />
            <Route
              element={
                <ProtectedRoute>
                  <UserLayout />
                </ProtectedRoute>
              }
            >
              <Route path="home" element={<Home />} />
              <Route path="meetings" element={<Meetings />} />
              <Route path="note-lib" element={<NoteLibrary />} />
              <Route path="note-trash" element={<NoteTrash />} />
              <Route path="file/*" element={<FileManager />} />
              <Route path="note/:Id" element={<Note />} />
            </Route>
            <Route path="*" element={<Navigate to={routes.home} replace />} />
          </Routes>
        </RouteContent>
      </div>
    </BrowserRouter>
  );
};
