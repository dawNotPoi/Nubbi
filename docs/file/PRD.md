# 文件管理模块 PRD

## 客户端目录归属（2026-12-16）

文件页统一放在 `client/src/views/FileManager/`，以 [MeetingRoom](../../client/src/views/MeetingRoom/index.tsx) 和[客户端组件架构规范](../../.agent/skills/client-component-architecture/SKILL.md)为准。路由只引入页面包入口，保留 `/file/*` 地址。归属见[目录整理方案](../infrastructure/client-directory-plan.md)，不保留旧路径转导出壳。

`useFileManagerController` 组合当前目录、选中项、写入、预览、拖放和移动弹窗。`useFileDirectory` 统一处理切换目录、空页回退与选择更新。`useFileDeletion` 在确认前固定操作对象，按服务端实际结果更新列表。移动和删除共用 `useFileManagerActions` 的刷新逻辑。仅当移动列表非空时打开移动弹窗。

跨页上传 UI 归入 `components/upload/`，共享上传 Hook 归入 `hooks/upload/`，分片调度、哈希及断点会话归入 `lib/upload/`。文件页只连接这些能力，保持上传、下载、分享和删除的权限及确认流程。

文件列表、用量、移动与删除回执的字段定义见 `shared/contracts/file.ts`。列表以 `kind` 区分文件与文件夹。服务端组装时保留 `Date`，客户端使用 JSON 中的时间字符串，允许空时间。上传记录和旧目录记录仍使用各自的字段范围。

## 2026-09-28 列表分页

本轮列表参数、返回结构与调用方迁移以[分页方案](../infrastructure/list-pagination-plan.md)为准，覆盖下文冲突的历史数组返回约定；权限与 UI 样式不变。

## 模块概述

文件模块定位为个人工作资料库。首期提供轻量的个人文件管理，先满足上传、查找、整理和取用文件的日常需求。笔记和会议引用文件留到中期。

**服务端**使用 `server/app/routes/file/`、`server/app/controller/file/` 和 `server/app/services/` 下的 `fileManagement/`、`fileUpload/`、`fileAccess/`。

**客户端**使用 `client/src/views/FileManager/`、`client/src/components/upload/`、`client/src/hooks/upload/` 和 `client/src/lib/upload/`。

## 首期功能范围（2026-12-15 确认）

| 场景 | 首期保留 | 本次重构需补齐 |
| --- | --- | --- |
| 上传 | 选择单个或多个文件、拖入文件、查看进度、暂停、继续、取消、失败重试和断点续传 | 新上传的文件与目标目录中的文件同名时自动编号 |
| 整理 | 新建文件夹、逐级浏览、面包屑导航、移动和删除，支持批量移动和批量删除 | 桌面端支持重命名已有文件和文件夹 |
| 查找与取用 | 当前目录搜索、类型筛选、排序、分页、预览、下载、复制有效期为 7 天的文件分享链接 | 沿用现有能力 |
| 存储 | 统计已用空间、上传预留和配额 | 列表左下角显示空间用量，点击查看明细 |

上传任务沿用现有队列，不设独立传输中心。首期不做整夹上传、文件回收站、版本管理、收藏、最近访问或复杂分享权限。用户仍可在资料库内创建文件夹并向其中上传文件。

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
- 上传任务保留用户选择时的原名用于重选和续传。完成后使用接口返回的最终文件名更新传输记录和成功提示。不能仅凭同名同大小丢弃内容不同的文件。相同账号、相同指纹和大小的未完成分片任务仍按已有协议恢复。
- 桌面端从系统拖入目录时明确提示已跳过，不遍历目录或扁平化上传其中的文件。一次拖入的普通文件仍可加入队列。
- 秒传只在同一用户内生效，必须同时匹配 hash 与数值型文件大小；跨用户不共享上传记录或物理文件。
- 小于 100MB 的文件计算完整 MD5，大文件计算包含文件大小的抽样 MD5；服务端仍独立比较 `size`。
- 小文件校验阶段占进度 0–10%，大文件抽样校验与初始化保持 0%；分片阶段分别从 10% / 0% 推进至 99%，合并完成才显示 100%。新上传、断点续传与刷新恢复使用相同计算口径。
- 分片大小按文件大小选择 5MB、10MB 或 20MB；服务端校验分片数量、索引和实际字节数。
- 最多同时启动 5 个未完成任务。超出的普通文件按加入顺序显示「排队中」，有空位后自动开始，可单独取消。排队阶段不校验、不占服务端配额。已启动的暂停、失败和待重选任务保留名额，完成或成功取消后释放。全局最多并发 6 个分片、单文件最多并发 3 个分片。
- 同一账号的其他窗口可能占用名额。初始化若返回 `TOO_MANY_UPLOADS`，保留原顺序和已算出的指纹，队首每隔 5 秒重新尝试一次。当前窗口不会同时重试整批任务，排队仍可取消。其他错误继续显示具体失败原因。
- 队列跨页面保留，切换账号时释放本地文件。刷新后仅恢复已在服务端登记的任务，尚未启动的本地文件需要重新选择。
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

文本和 Markdown 按 UTF-8 显示原文，中文字符不作为二进制数据判断依据。Office 文件的结构化预览保留静态内容，解析失败时仍可尝试文本预览。媒体与 PDF 沿用签名流地址，切换文件或关闭预览时取消旧请求并释放临时图片地址。

---

## 客户端页面

### 文件管理 `/file/*`

下表路径相对 `client/src/views/FileManager/`，按实际复用范围归属。

| 位置 | 职责 |
| --- | --- |
| `index.tsx` | 默认导出 `FileManager`，协调桌面与移动端呈现、弹窗及可选的快捷键绑定 |
| `hooks/` | 页面查询、目录导航、选中状态和操作。菜单、工具栏、拖拽、快捷键共用相同的业务动作 |
| `model/` | 跨组件的路径、排序、文件类型和预览资格等纯逻辑，避免控制器依赖弹窗内部文件 |
| `components/FileToolbar/` | 面包屑、搜索、筛选与上传任务入口 |
| `components/FileList/` | 表头、文件行、行内改名、菜单、拖放与浮动批量操作栏 |
| `components/FileMoveDialog/`、`components/FilePreviewModal/` | 移动目标树和预览渲染各自内聚，保留预览按需加载 |
| `components/MobileFileManager/` | 保留移动端浏览、选择模式和操作面板，与桌面共享业务动作 |
| `shortcuts/fileShortcuts.ts` | 桌面列表和预览的可选按键映射、作用域判断与快捷键提示 |

页面、复合组件目录和叶子组件用大驼峰，如 `FileList/index.tsx`、`FileBatchBar.tsx`。每个组件包的 `index.tsx` 只默认导出一个同名主组件。函数、变量、工具模块用小驼峰，Hook 用 `useXxx.ts`，例如 `useFileSelection.ts`、`folderTree.ts`。常量遵循项目大写下划线规范，专属样式用包内 `style.css`。单包私有文件放在包内，兄弟包共享逻辑提到最近的公共父包，不互相穿透导入。

页面按目录、筛选、选择、拖放、预览与写操作组合状态。面包屑只接收路径、导航回调、投放区和当前拖放目标，文件行只接收本行状态及所需动作。页脚按分页、配额和批量操作传递参数，桌面子组件无须依赖完整页面控制器。文件记录契约供目录、文件访问与上传接口共用，上传接口直接从所在模块引入。

### 快捷键的接入与移除

- 只有页面入口引用 `shortcuts/fileShortcuts.ts`。列表和预览分别接收可省略的局部事件处理函数与提示，不依赖快捷键模块的类型或常量，不挂全局键盘监听。
- 快捷键只调用注入的动作。例如 F2 和菜单「重命名」进入同一编辑流程，Delete 和菜单「删除」进入同一确认流程。模块不持有文件数据、选中状态或请求逻辑。
- 焦点所在区域决定可用操作。输入法组字、文本输入、菜单、播放器、其他弹窗和已处理的事件不触发文件快捷键。预览仅接管自己的左右切换键，不能触发背后列表的删除。
- 移除验证：删除入口的导入及绑定和 `shortcuts/`，无需修改业务动作、行组件或菜单。类型检查和构建应通过，菜单无失效提示。单击、双击、修饰键点选、拖拽、预览按钮和删除确认仍可用。Tab 焦点、按钮激活、菜单导航、输入框 Enter 提交与 Esc 取消属于控件本身，始终保留。

---

## 桌面传输面板（2026-12-15 确认）

- 工具栏保留「传输」入口，上传后自动展开，关闭浮层不取消任务。未完成数包括暂停、失败和待重选。收起时显示按文件大小加权的进度环或暂停、异常图标，异常提示与未完成数分开。空队列可直接选择普通文件。
- 使用项目 Popover，宽 400px，在可用高度和 520px 内滚动任务区。标题与关闭按钮保持可见。未完成任务在前，已完成记录在后，可折叠、单项移除或清除记录。清除只作用于历史记录，保留文件及未完成任务。
- 任务行显示类型图标、可截断主名、后缀、进度、大小和状态。支持本地预览的常用位图在 8MB 内显示缩略图，解码失败或过大时回退到图标。临时图片地址在卸载时释放，文件内容不进入持久化存储。
- 上传中用蓝色进度并显示实际速度，暂停保留进度并提供继续，失败显示原因和可用的重试入口。目标目录与预计剩余时间可通过悬停查看。校验、初始化、合并与等待重新选择分别展示，不伪造速度。继续保留合并时禁止取消、服务端确认后才移除取消项以及账号切换时释放本地任务的约束。
- 桌面传输视图使用真实 Jotai 上传队列。移动端保留原有底部面板，复用上传及清理动作。Artideck 的示例、模拟进度和演示提示只用于设计评审。

## 可复用组件

| 组件 | 路径 | 用途 |
|------|------|------|
| TransferPanel | `components/upload/TransferPanel/` | 桌面上传浮层、工具栏指示与任务行 |
| FileGlyph | `components/file/FileGlyph.tsx`、`lib/file/presentation.ts` | 文件列表和传输行共用类型图标、后缀和大小展示 |
| UploadListWrapper | `components/upload/UploadListWrapper` | 移动端上传任务面板 |
| UploadItem | `components/upload/UploadItem` | 移动端单项上传进度与操作 |
| GlobalUpload | `hooks/upload/useGlobalUpload.ts` | 全局上传管理 hook |
| ImgToGitupload | `components/note/NoteDocument/NoteCoverUpload.tsx` | 笔记页面内部的封面图片上传 |
| MarkdownUpload | `components/upload/MarkdownUpload` | Markdown 文件导入 |

---

## 状态管理

| Atom | 路径 | 用途 |
|------|------|------|
| 上传队列 | `store/atom/uploadTaskAtom.ts` | 上传任务状态 |

文件列表由 TanStack Query 按目录、分页、搜索、分类和排序条件缓存。目录切换、查询条件或页码变化会清空当前页选择；上传和写操作完成后精确刷新受影响目录。

上传任务元数据持久化到浏览器本地存储。刷新后客户端查询服务端任务状态，用户重新选择名称、大小和指纹一致的原文件后继续上传。浏览器不持久化文件 Blob。同一会话再次选择相同内容的文件时，后一个任务等待同指纹的前一个任务结束再初始化，避免同时写入一套分片。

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

## 交互基线（2026-12-15 更新）

- 桌面首期只提供列表视图。单击选中，双击文件预览，双击文件夹进入目录。保留显式打开入口。
- 行尾菜单和右键共用操作定义。文件提供预览、下载、复制分享链接、重命名、移动到和删除。文件夹提供打开、重命名、移动到和删除。右键未选中项先单选该项，右键多选中的任一项只提供对整组的移动和删除。
- 有选中项时在列表底部显示浮动操作栏，包含已选数量、移动、删除、取消选择。清空后隐藏，表头始终保留，列表不跳动，末行和分页仍可操作。
- 文件名与扩展名分开渲染：主名尾部省略，扩展名始终可见；搜索命中的片段高亮。
- 时间列悬停显示完整时间戳；文件大小与时间使用等宽数字对齐。
- 桌面端点击列头切换排序（文件名、最近修改）；移动端保留工具栏排序下拉。
- 空目录显示“上传文件 / 新建文件夹”入口；搜索或筛选无结果时显示“清除筛选”。
- 面包屑超过 4 级时把中间层级折叠进下拉菜单，并保留根目录与最近两级。
- 桌面端支持 Shift 连续选择与 Ctrl/Cmd 点选。列表快捷键启用时，↑↓、Home、End 移动焦点，Shift+↑↓ 连续选择，Enter 打开，空格切换选择，F2 重命名单项，Delete 发起删除确认，Ctrl/Cmd+A 全选当前页，Esc 清空选择。
- 支持拖拽移动：拖拽已选行到文件夹行或面包屑完成移动，多选整体拖拽，禁止拖到自身；拖拽过程高亮有效目标。
- 拖入本地文件时，落在列表空白处上传到当前目录，落在文件夹行或面包屑上则上传到对应目录。拖拽过程中提示上传目标。资料库内已有文件夹的拖拽移动保持不变。
- 桌面端允许重命名已有文件和文件夹，保留新建文件夹后的即时命名流程。行内编辑时，文件默认选中主名并保留扩展名，文件夹选中全名。Enter 提交，Esc 取消，输入法组字时交给输入法处理。
- 文件预览提供上一项和下一项按钮，按当前页的可预览文件顺序切换，标题显示当前位置。启用快捷键时可按 ←/→，焦点在播放器或输入控件内时不触发。
- 列表底部左侧显示项目总数和用量入口，中央显示浮动批量操作栏，右侧保留分页。空间摘要合计已用与预留，明细分开展示。删除、上传初始化、取消和完成后自动刷新。页头沿用[桌面工作区规范](../ui/rebuild-plan.md)，不常驻显示存储限额。
- 排序方式与类型筛选在浏览器本地持久化，重新进入文件页沿用上次选择。

---

## 界面设计基线

- 文件页复用[桌面工作区规范](../ui/rebuild-plan.md)中的共享页头和工具栏。保留[2026-07-20 的 File Library HTML 设计稿](./design-options/07-macos-finder/index.html)供历史查阅。
- 外层继续使用 Nubbi Client 的 SideBar、共享 Header 和移动底部导航，文件页面不再增加 Finder 窗口或内部侧栏。
- 当前目录搜索、类型筛选和排序由服务端在分页前执行，结果始终保持文件夹优先；UI 固定每页 20 项。
- 桌面单击行选择、双击或显式按钮打开；移动端单击打开，复选框负责选择。新建文件夹成功后立即进入行内重命名。

## 已知遗留

- 中期设计笔记与会议引用。笔记正文以 Markdown 保存，需验证其他系统拿到文档后如何获取并打开附件。临时下载链接会过期，随文档打包附件并使用相对路径是候选方案。
