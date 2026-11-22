import { ProtectedRoute } from "@/components/routing/auth-guards";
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
const AuthLayout = lazy(() => import("./views/login"));
const LoginPage = lazy(() => import("./views/login/pages/LoginPage"));
const RegisterPage = lazy(() => import("./views/login/pages/RegisterPage"));
const ResetPasswordPage = lazy(() => import("./views/login/pages/ResetPasswordPage"));

/** @returns 包含统一认证守卫的客户端路由树。 */
export const RouteWrapper = (): ReactElement => {
  return (
    <BrowserRouter>
      <div className="App mx-auto overflow-hidden">
        <RouteContent>
          <Routes>
            <Route path={routes.root} element={<Navigate to={routes.home} replace />} />
            <Route element={<AuthLayout />}>
              <Route path={routes.login} element={<LoginPage />} />
              <Route path={routes.register} element={<RegisterPage />} />
              <Route path={routes.resetPassword} element={<ResetPasswordPage />} />
            </Route>
            <Route path={routes.meeting(":roomId")} element={<MeetingAccessGuard />} />
            <Route
              element={
                <ProtectedRoute>
                  <UserLayout />
                </ProtectedRoute>
              }
            >
              <Route path={routes.home} element={<Home />} />
              <Route path={routes.meetings} element={<Meetings />} />
              <Route path={routes.noteLib} element={<NoteLibrary />} />
              <Route path={routes.noteTrash} element={<NoteTrash />} />
              <Route path={`${routes.file}/*`} element={<FileManager />} />
              <Route path={routes.note(":Id")} element={<Note />} />
            </Route>
            <Route path="*" element={<Navigate to={routes.home} replace />} />
          </Routes>
        </RouteContent>
      </div>
    </BrowserRouter>
  );
};
