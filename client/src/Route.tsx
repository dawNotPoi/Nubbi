import { ProtectedRoute } from "@/components/routing/AuthGuards";
import { RouteContent } from "@/components/routing/RouteContent";
import { routes } from "@/utils/routes";
import { lazy, type ReactElement } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

const UserLayout = lazy(() => import("@/components/layout/UserLayout"));
const NoteEditor = lazy(() => import("./views/NoteEditor"));
const FileManager = lazy(() => import("./views/FileManager"));
const HomePage = lazy(() => import("./views/HomePage"));
const MeetingRoom = lazy(() => import("./views/MeetingRoom"));
const MeetingManager = lazy(() => import("./views/MeetingManager"));
const NoteLibrary = lazy(() => import("./views/NoteLibrary"));
const AuthLayout = lazy(() => import("./views/login"));
const LoginPage = lazy(() => import("./views/login/pages/LoginPage"));
const RegisterPage = lazy(() => import("./views/login/pages/RegisterPage"));
const ResetPasswordPage = lazy(() => import("./views/login/pages/ResetPasswordPage"));

/**
 * @returns 包含统一认证守卫的客户端路由树。
 */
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
            <Route path={routes.meeting(":roomId")} element={<MeetingRoom />} />
            <Route
              element={
                <ProtectedRoute>
                  <UserLayout />
                </ProtectedRoute>
              }
            >
              <Route path={routes.home} element={<HomePage />} />
              <Route path={routes.meetings} element={<MeetingManager />} />
              <Route path={routes.noteLib} element={<NoteLibrary />} />
              <Route path={routes.noteTrash} element={<NoteLibrary trashRoute />} />
              <Route path={`${routes.file}/*`} element={<FileManager />} />
              <Route path={routes.note(":Id")} element={<NoteEditor />} />
            </Route>
            <Route path="*" element={<Navigate to={routes.home} replace />} />
          </Routes>
        </RouteContent>
      </div>
    </BrowserRouter>
  );
};
