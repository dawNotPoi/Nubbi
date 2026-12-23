# 模块索引

> 用途：根据变更文件判断所属模块和需要阅读/更新的 PRD。
> 只在需要判断模块归属时读取本文件；不要把它作为每次任务的默认上下文。

## 使用方式

1. 用下方路径前缀或 glob 匹配变更文件。
2. 收集涉及模块并读取对应 PRD。
3. 仅当新增/修改 API、组件接口、数据模型、依赖或用户可见流程时更新 PRD。
4. 纯重构、样式微调、Bug 修复、内部实现优化通常不更新 PRD；仅在用户要求更新 changes 或 commit 时记录到 `docs/changes/YYYY-MM-DD.md`。

## 模块映射

| 模块 | PRD | 路径 |
|------|-----|------|
| note | `docs/note/PRD.md` | `server/app/routes/note/**`, `server/app/routes/open-notes/**`, `server/app/controller/open-notes/**`, `server/app/services/note/publication-scope.ts`, `server/app/controller/note/**`, `server/app/models/note*.ts`, `client/src/views/NoteEditor/**`, `client/src/views/NoteLibrary/**`, `client/src/components/note/**`, `client/src/lib/note/**`, `client/src/store/atom/note/**`, `client/src/api/note.ts`, `client/src/api/tag.ts`, `client/src/store/atom/tagAtom.ts`, `client/src/hooks/useNoteDraft.ts`, `shared/contracts/note.ts`, `client/src/components/layout/WorkspaceSidebar/components/NoteMenu/**`, `client/src/components/layout/WorkspaceSidebar/hooks/**`, `client/src/components/editor/TiptapEditor/**` |
| auth | `docs/auth/PRD.md` | `server/app/routes/auth/**`, `server/app/controller/auth/**`, `server/app/services/auth/**`, `server/app/lib/auth.ts`, `server/app/lib/authUser.ts`, `server/app/lib/apiKeyRequestGuard.ts`, `server/app/lib/email*.ts`, `server/app/lib/*Verification.ts`, `server/app/middleware/authentication.ts`, `server/app/middleware/session.ts`, `server/app/middleware/trustedOrigin.ts`, `client/src/views/login/**`, `client/src/components/account/ApiTokenModal/**`, `client/src/components/account/**`, `client/src/api/apiKey.ts`, `shared/contracts/apiKey.ts`, `client/src/lib/auth/**`, `client/src/components/routing/AuthGuards.tsx` |
| meeting | `docs/meeting/PRD.md` | `server/app/routes/meeting/**`, `server/app/controller/meeting/**`, `server/app/services/meeting/**`, `server/app/models/meeting*.ts`, `server/app/socket/meeting/**`, `client/src/views/MeetingManager/**`, `client/src/views/MeetingRoom/**`, `client/src/components/meeting/**`, `client/src/api/meeting.ts`, `client/src/store/atom/meetingAtom.ts`, `shared/contracts/meeting.ts` |
| file | `docs/file/PRD.md` | `server/app/routes/file/**`, `server/app/controller/file/**`, `server/app/services/file*/**`, `server/app/models/file/**`, `server/app/lib/fileUploadPolicy.ts`, `client/src/views/FileManager/**`, `client/src/components/file/**`, `client/src/lib/file/**`, `client/src/components/upload/**`, `client/src/hooks/upload/**`, `client/src/lib/upload/**`, `client/src/store/atom/uploadTaskAtom.ts`, `client/src/api/file*.ts`, `shared/contracts/file.ts` |
| image | `docs/image/PRD.md` | `server/app/routes/image/**`, `server/app/controller/image.ts`, `server/app/services/image/**`, `server/app/models/image*.ts`, `client/src/api/fileAccess.ts`, `client/src/components/note/NoteDocument/NoteCoverUpload.tsx` |
| summary | `docs/summary/PRD.md` | `server/app/routes/summary/**`, `server/app/controller/summary.ts`, `server/app/models/summary.ts` |
| home | `docs/home/PRD.md` | `client/src/views/HomePage/**` |
| knowledge-base | `docs/knowledge-base/phase2-mcp-auth-PRD.md`, `docs/knowledge-base/phase3-knowledge-base-PRD.md`, `docs/knowledge-base/phase4-external-ingestion-PRD.md` | `mcp/**`, `server/app/controller/mcp/**`, `server/app/routes/mcp/**`, `server/app/lib/mcpPolicy.ts`（Phase 3/4 的 embedding、kb、ingestion 服务与知识库路由尚未实现，路径见对应 PRD） |
| infrastructure | `docs/infrastructure/PRD.md` | `server/app/middleware/**`, `server/app/lib/db.ts`, `server/app/lib/env.ts`, `server/app/common/**`, `server/app/socket/**`, `server/app/index.ts`, `client/src/Route.tsx`, `client/src/AppProvider.tsx`, `client/src/App.tsx`, `client/src/store/atom/common.ts`, `client/src/api/request.ts`, `client/src/api/collectPages.ts`, `shared/contracts/response.ts`, `shared/contracts/pagination.ts`, `client/src/components/layout/**`, `client/src/components/routing/**`, `client/src/lib/routing/**`, `client/src/components/brand/**`, `client/src/components/ui/**`, `client/src/styles/**`, `client/src/utils/**`, `.agent/**`, `docs/**`, `scripts/**`, `package.json`, `docker-compose.yml` |
| blog | `docs/blog/PRD.md` | `blog/**` |
