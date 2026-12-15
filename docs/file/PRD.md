# 文件管理模块 PRD

## 客户端目录归属（2026-10-19）

文件列表、移动弹窗、移动端呈现、controller 与页面模型统一在 `views/file-manage/{components,hooks,model}/`。首页和文件页共享的上传 UI 归入 `components/upload/`，共享上传 Hook 归入 `hooks/upload/`，分片调度、哈希及断点会话归入 `lib/upload/`。详见[目录整理方案](../infrastructure/client-directory-plan.md)，不改变上传、预览、分享或删除契约。

## 2026-09-28 列表分页

本轮列表参数、返回结构与调用方迁移以[分页方案](../infrastructure/list-pagination-plan.md)为准，覆盖下文冲突的历史数组返回约定；权限与 UI 样式不变。

## 模块概述

完整的文件管理系统，支持大文件分片断点续传、文件夹层级管理、文件预览和分享。

**服务端**: `server/app/routes/file/` + `server/app/controller/file/` + `server/app/services/fileManagement/` + `server/app/services/fileAccess/`
**客户端**: `client/src/views/file-manage/` + `client/src/components/upload/` + `client/src/hooks/upload/` + `client/src/lib/upload/`

---

## RustFS 对象存储（2026-11-22）

文件内容存入私有 S3 Bucket。Express 校验用户、目录和权限，MongoDB 保存文件元数据、上传任务和配额。浏览器使用短期预签名 URL 与 RustFS 传输文件。Compose 单节点通过独立数据卷持久化，容器内部地址用于管理对象，浏览器可访问的地址用于签名。开发阶段直接使用新存储，无需迁移历史文件。笔记与头像的独立图床沿用其原有接口。

文件与上传会话分别写入 MongoDB 的 `s3files` 和 `s3uploadtasks`。文件夹沿用现有目录模型。重命名、移动和同一用户内的秒传只改变数据库记录，私有对象由最后一个文件引用释放。

续传使用账号目录锁内已读取的上传任务，并向 RustFS 查询实际分片。批量删除在同一份账号目录快照中展开所有选中的目录，重叠子树只处理一次。上传任务回收和后台删除队列共用最终引用检查，按桶名和对象键确认引用数为零后才删除对象。

[文件直传与读取流程](./object-storage.excalidraw)

## 数据模型

### File
```
{
  name:        string          // 文件名
  extension:   string          // 扩展名
  mimeType:    string          // MIME 类型
  size:        number          // 文件大小（字节）
  hash:        string          // 完整/抽样 MD5；与 size 共同识别文件
  folderId:    ObjectId | null // 所属文件夹
  ownerId:     string          // 上传者 ID
  bucket:      string          // 私有存储桶
  objectKey:   string          // 不随移动或改名变化的对象键
  status:      'active' | 'recycled' | 'processing'
  createdAt:   Date
  updatedAt:   Date
}
```

### Folder
```
{
  name:      string
  parentId:  ObjectId | null   // 父文件夹
  path:      string            // 完整路径
  ownerId:   string
  createdAt: Date
  updatedAt: Date
}
```

### UploadTask（分片上传任务）
```
{
  fileHash:       string        // 文件哈希
  ownerId:        string
  fileName:       string
  totalSize:      number
  folderId:       ObjectId | null
  totalChunks:    number
  chunkSize:      number
  bucket:         string
  objectKey:      string        // 此上传任务独占的对象键
  s3UploadId?:    string        // 创建 Multipart 后登记的存储端会话 ID
  mergeToken?:    string        // 合并租约 fencing token
  mergeLeaseExpiresAt?: Date    // 合并租约到期时间
  cleanupToken?:  string        // 过期清理 claim，仅内部使用
  status:         'uploading' | 'merging' | 'completed' | 'failed'
  expiresAt:      Date          // 默认 24 小时，由维护任务显式清理
}
```

---

## API 端点

### 上传
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/file/init` | 使用 `ownerId + hash + size` 在用户内秒传，或返回续传任务 |
| POST | `/file/upload/part-url` | 凭登录身份提交 `{ uploadId, chunkIndex }`（下标从零开始）并获取 `{ url }`。浏览器向此地址直接 PUT 分片，重试时重新申请签名。 |
| POST | `/file/merge` | 向存储端核对编号、大小与 ETag，完成 Multipart 并登记文件 |
| GET | `/file/upload/:uploadId` | 查询任务及存储端已收到的分片 |
| DELETE | `/file/upload/:uploadId` | 取消上传并清理未完成的 Multipart |

### 上传约定

- 同一目录内再次上传同名文件时保留原件，给新文件自动递增编号。例如连续上传三次 `方案.pdf`，目录中依次出现 `方案.pdf`、`方案 (1).pdf`、`方案 (2).pdf`。其他目录的同名文件不影响编号。
- 普通上传和秒传遵循相同的命名规则，不弹出覆盖选择。同一任务的重试或断点续传不额外创建文件。
- 由服务端在用户目录锁内、创建文件记录前分配可用名称。只比较同账号同一父目录下的活跃文件和文件夹，按完整名称区分大小写。从 1 起选取第一个空闲编号，放在最后一段扩展名前。`.env` 这类仅有起始点号的名称按无扩展名处理。超出 255 个 UTF-16 码元时优先缩短主名并保留完整字符。已有文件和对象键不变。
- 秒传只在同一用户内生效，必须同时匹配 hash 与数值型文件大小；跨用户不共享上传记录或物理文件。
- 小于 100MB 的文件计算完整 MD5，大文件计算包含文件大小的抽样 MD5；服务端仍独立比较 `size`。
- 小文件校验阶段占进度 0–10%，大文件抽样校验与初始化保持 0%；分片阶段分别从 10% / 0% 推进至 99%，合并完成才显示 100%。新上传、断点续传与刷新恢复使用相同计算口径。
- 分片大小按文件大小选择 5MB、10MB 或 20MB；服务端校验分片数量、索引和实际字节数。
- 客户端最多保留 5 个未完成任务，全局最多并发 6 个分片、单文件最多并发 3 个分片。
- 默认限制为单文件 10GB、单用户 100GB，可通过服务端环境变量覆盖。
- 完成前通过 ListParts 读取实际分片，完成后通过 HeadObject 核对对象大小。若存储端完成后数据库提交中断，重试时凭任务的独立对象键恢复。
- 秒传与完成落库时，在用户级目录结构锁内重新校验目标目录。完成请求使用可接管的租约，重复请求应返回同一文件。
- 未完成任务在取消、账户删除或到期后中止 Multipart，清理无引用对象。后台任务重试存储故障。
- `UploadTask.expiresAt` 使用普通扫描索引，不使用 Mongo TTL 自动删除；后台维护按小时显式回收，清理失败时保留任务以便重试。
- 上传初始化、合并和任务状态接口只返回公开文件 DTO，不返回 `bucket`、`objectKey`、`hash`、`ownerId` 或上传内部字段；任务关联文件会再次带 `ownerId` 查询。

### 文件夹
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/file/createfolder` | 创建文件夹。body: `{ name, parentId? }` |
| GET | `/file/folders` | 获取所有文件夹 |
| GET | `/file/list` | 规范化目录列表；支持分页、当前目录搜索、类型筛选和排序 |
| POST | `/file/list` | 旧版全量目录列表，保留一个兼容周期 |

`GET /file/list` 使用 `limit/offset` 分页：`limit` 默认 20、范围 1–50，`offset` 默认 0。可选参数为 `parentId`、`query`、`category`（`all/folder/document/image/video/audio/archive/other`）、`sortBy`（`name/updatedAt`）和 `sortOrder`（`asc/desc`）。响应 `data` 为 `{ items, total, count, limit, offset, hasMore, nextOffset, breadcrumbs }`；`items` 是带 `kind` 的文件/文件夹联合类型，文件夹始终排在文件之前，并以 `_id` 作为稳定排序兜底。列表 DTO 不返回 `bucket`、`objectKey`、`hash` 或 `ownerId`，`breadcrumbs` 由服务端按 owner 校验后生成完整祖先链。

### 操作
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/file/rename` | 重命名。body: `{ _id, name, kind: 'file'|'folder' }` |
| POST | `/file/move` | 移动。body: `{ _id, kind, targetFolderId }`；`null` 表示根目录 |
| POST | `/file/move-conflicts` | 移动前按 `{ targets: [{ id, kind }] }` 查询同一账号下含同名项的目标目录 ID，根目录用 `null` 表示 |
| POST | `/file/move-batch` | 批量移动。body: `{ targets: [{ id, kind }], targetFolderId }`；返回 `moved/skipped/failed` 明细 |
| POST | `/file/delete` | 永久删除。body: `{ fileId, kind }` |
| POST | `/file/delete-batch` | 批量永久删除。body: `{ targets: [{ id, kind }] }`；兼容旧 `fileIds` |

单项和批量删除均需确认，明确提示永久删除后无法恢复。删除文件夹时说明包含其全部内容，批量删除时显示所选项数。文件不进入笔记回收站。

新建文件夹先分配可用的默认名称，如「新建文件夹 (1)」，再进入行内命名。手动改名或移动遇到同名文件或文件夹时，保留原名和位置，提示冲突，不覆盖、不自动改名。移动弹窗标记不可选的同名目标。提交时在目录锁内重新检查，单项冲突返回 409，批量移动仍按项返回成功、跳过和失败原因。

目录创建、改名、移动和包含文件夹的删除共用 owner 级 Mongo 租约锁，防止并发操作形成重名、循环、孤儿目录或按旧层级快照误删。
永久删除和账户清理会在删除数据库引用前写入持久化物理清理队列；存储端删除失败不会回滚已经完成的逻辑删除，后台任务会按 owner 锁定后重试，确认仍有其他文件引用时则安全移除队列项。

### 用量与配额
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/file/stats` | 当前用户存储用量（已用、上传中预留、配额、文件/文件夹数） |

`GET /file/stats` 返回 `{ usedBytes, reservedBytes, quotaBytes, fileCount, folderCount }`。`usedBytes` 为活跃文件大小合计，`reservedBytes` 为未完成上传任务预留的大小，二者与上传配额校验共用同一统计口径；`quotaBytes` 来自服务端环境变量。

上传初始化成功、取消成功、上传完成和删除完成后刷新用量缓存；暂停仍保留服务端预留，不提前扣减展示值。

### 预览和下载
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/file/preview-url/:fileId` | 返回应用签名预览入口。传 `direct=1` 可获取短时 S3 GET 地址供浏览器读取文档 |
| GET | `/file/stream/:fileId` | 校验应用签名并重定向至 RustFS，支持媒体 Range 请求 |
| GET | `/file/preview/:fileId` | 校验所有者，重定向至可内联显示的对象 |
| GET | `/file/download-url/:fileId` | 已登录用户领取带附件文件名的短时 S3 地址 |
| GET | `/file/download/:fileId` | 校验所有者并重定向下载 |
| GET | `/file/public-download/:fileId` | 校验分享签名和有效期后重定向下载 |
| GET | `/file/share-url/:fileId` | 生成可分享的应用入口，访问时重新检查文件记录 |

---

## 客户端页面

### 文件管理 `/file/*`
- `client/src/views/file-manage/index.tsx` — 页面编排
- `client/src/views/file-manage/hooks/` — 查询、分页和文件操作控制器
- `client/src/views/file-manage/components/` — 工具栏、路径、文件列表、批量操作和移动面板
- `client/src/views/file-manage/components/FilePreviewModal.tsx` — 文件预览弹窗

---

## 可复用组件

| 组件 | 路径 | 用途 |
|------|------|------|
| UploadListWrapper | `components/upload/UploadListWrapper` | 上传任务列表 UI |
| UploadItem | `components/upload/UploadItem` | 单个上传项（进度条） |
| GlobalUpload | `hooks/upload/useGlobalUpload.ts` | 全局上传管理 hook |
| ImgToGitupload | `views/note/components/note-cover-upload.tsx` | 笔记页面内部的封面图片上传 |
| MarkdownUpload | `components/upload/MarkdownUpload` | Markdown 文件导入 |

---

## 状态管理

| Atom | 路径 | 用途 |
|------|------|------|
| 上传队列 | `store/atom/FileAtom.ts` | 上传任务状态 |

文件列表由 TanStack Query 按目录、分页、搜索、分类和排序条件缓存。目录切换、查询条件或页码变化会清空当前页选择；上传和写操作完成后精确刷新受影响目录。

上传任务元数据持久化到浏览器本地存储。刷新后客户端查询服务端任务状态，用户重新选择名称和大小一致的原文件后继续上传；浏览器不持久化文件 Blob。

---

## 如何开发新功能

### 验证兼容的 S3 服务

更换服务前核实分片签名、清单分页、取消、完成重试、Range、中文文件名与 CORS。对象迁移与服务配置分别处理。

### 添加文件转换/处理
1. 在文件上传完成后的 merge 阶段添加处理步骤
2. 利用 `status: 'processing'` 状态标识处理中
3. 前端通过轮询或 WebSocket 获取处理进度

---

## 依赖关系

- 依赖 **auth** 模块（认证）
- 服务端通过 AWS SDK for JavaScript v3 调用 S3 并签名，客户端使用 HTTP 直传。

## 移动端行为

- 文件列表在窄屏仅展示选择、名称和行级操作；点击文件或文件夹打开，复选框用于批量选择。
- 文件夹面包屑允许横向滚动，顶部操作按可用宽度换行。
- 上传队列在移动端以底部面板展示，移动和预览对话框不得超出视口。
- 键盘操作、右键菜单和拖拽仅面向桌面端；移动端排序使用工具栏下拉，不使用列头排序。

---

## 交互基线（2026-09-11）

- 文件名与扩展名分开渲染：主名尾部省略，扩展名始终可见；搜索命中的片段高亮。
- 时间列悬停显示完整时间戳；文件大小与时间使用等宽数字对齐。
- 桌面端点击列头切换排序（文件名、最近修改）；移动端保留工具栏排序下拉。
- 空目录显示“上传文件 / 新建文件夹”入口；搜索或筛选无结果时显示“清除筛选”。
- 面包屑超过 4 级时把中间层级折叠进下拉菜单，并保留根目录与最近两级。
- 桌面端支持键盘操作：↑↓/Home/End 移动焦点，Shift+↑↓ 连续选择，Enter 打开，空格切换选择，Delete 删除，Ctrl/Cmd+A 全选，Esc 清空选择；焦点在输入框内时不触发。
- 行内操作按钮、菜单和输入控件独立处理键盘事件，列表不拦截其 Enter / 空格；文件名与行焦点继续支持列表快捷键，输入法组合期间不触发。
- 桌面端支持 Shift 连续选择与 Ctrl/Cmd 点选；右键列表行打开与行级菜单相同的上下文菜单，右键未选中行时先选中该行。
- 支持拖拽移动：拖拽已选行到文件夹行或面包屑完成移动，多选整体拖拽，禁止拖到自身；拖拽过程高亮有效目标。
- 支持拖拽上传：文件或整个文件夹拖入列表上传到当前目录，拖到文件夹行或面包屑上传到对应目录；拖拽过程显示上传目标提示。
- 普通文件和已有文件夹仍不提供重命名入口，只保留新建文件夹后的即时命名流程。
- 文件预览支持 ←/→ 在同目录可预览文件间切换，标题显示当前位置；焦点在播放器或输入控件内时不触发。
- 文件页标题下方显示存储用量（已用 / 配额，含上传中预留）；删除和上传完成后自动刷新。
- 排序方式与类型筛选在浏览器本地持久化，重新进入文件页沿用上次选择。

---

## 界面设计基线（2026-07-20）

- [已确认的 File Library HTML 设计稿](./design-options/07-macos-finder/index.html)
- 页面复用 Note Library 的中性灰白主题、40px 标题、44px 桌面列表行、低对比边界和渐进式操作；不渲染文件或文件夹类型图标。
- 外层继续使用 Nubbi Client 的 SideBar、共享 Header 和移动底部导航，文件页面不再增加 Finder 窗口或内部侧栏。
- 当前目录搜索、类型筛选和排序由服务端在分页前执行，结果始终保持文件夹优先；UI 固定每页 20 项。
- 桌面单击行选择、双击或显式按钮打开；移动端单击打开，复选框负责选择。新建文件夹成功后立即进入行内重命名。
- 普通文件和已有文件夹的行级菜单不提供重命名按钮；保留新建文件夹后的即时命名流程。

> HTML 文件仅作为视觉基线，真实页面使用 React、Tailwind、Ant Design 基础控件和现有文件 API 实现。
