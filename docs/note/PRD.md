# 笔记模块 PRD（重构版）

## 标签展示一致性（2026-11-22）

标签名称仍为唯一数据；编辑器与首页共享 `lib/note/tag-style.ts` 的名称散列规则，相同名称始终使用相同色组。八组颜色在 theme.css 集中定义，使用低饱和底色和同色系深色文字。标签面板的操作、悬停与按压沿用侧栏的中性色。标签颜色调整只影响展示。

## Sidebar 目录操作（2026-11-22）

目录行平时只显示笔记图标和标题。所有笔记均可悬停并点击箭头展开，右侧同时浮现「创建子笔记 / 删除笔记」两个浅灰图标按钮。根目录为空时用「创建第一篇笔记」直接进入根级创建流程。展开时读取直属子笔记，首次等待时显示加载状态，成功且列表为空时在下一层显示浅灰静态行「还没有子笔记哦」，尺寸和标题对齐方式与同层笔记一致，无背景和操作，失败时显示重试入口。创建首篇或移除最后一篇子笔记后，同一展开位置随列表更新。操作区不预留空间，使用当前行底色覆盖标题右侧，不挤压标题，不新增键盘显隐交互。新建仍打开原草稿弹窗并保留存放位置、保存与取消行为，弹窗由目录节点持有。根级创建在「我的笔记」标题旁使用纯图标按钮；回收站位于侧栏底部，原拖放和删除业务语义不变。视觉与尺寸以 UI 重构方案 Phase 4 完整版本为准。

## 新建笔记弹窗

首页与侧栏共用的新建笔记弹窗省略右上角关闭按钮，保留点击遮罩和 Escape 关闭。弹窗按视口确定高度，仅顶部的存放位置和「在完整页面中打开」工具栏固定。弹窗与完整笔记页共用文档编辑区，封面、标题、标签和正文按顺序一起滚动。空草稿和短文档没有滚动条，整篇文档超过可用高度时才纵向滚动。弹窗内的封面与标签写入同一篇草稿，打开完整页面后继续编辑。

## 客户端目录归属（2026-10-19）

路由加载优化：笔记页与 Sidebar 新建笔记弹窗中的编辑器按需加载；弹窗内显示真实加载提示，标题、草稿 controller 和存放位置继续由原组件持有。切换屏幕尺寸不重挂载笔记页，不改变保存、冲突处理或关闭语义。

笔记库入口、列表、工具栏和页面 controller 归入 `views/note-library/`，回收站归入 `views/note-trash/`。完整编辑页的草稿 Hook 和目录导航归入 `views/note/`。共享的文档布局、封面上传与标签编辑归入 `components/note/document/`，新建草稿弹窗归入 `components/note/create-note/`，目标选择器归入 `components/note/target-picker/`。正文编辑器归入 `components/editor/tiptap/`，缓存、查询 key 和层级规则归入 `lib/note/`。详见[目录整理方案](../infrastructure/client-directory-plan.md)。

## 2026-09-28 列表分页

本轮列表参数、返回结构与调用方迁移以[分页方案](../infrastructure/list-pagination-plan.md)为准，覆盖下文冲突的历史数组返回约定；权限与 UI 样式不变。

## 2026-09-05：Nubbi Blog 公开阅读接入

已发布 Note 通过新增 `/blog/posts`、`/blog/posts/:id`、`/blog/tags` 提供公开阅读。
统一排除未发布、已删除和设置密码的笔记，仅返回白名单展示字段；管理 API 仍要求认证。
具体契约、路由与缓存边界见 [`博客 PRD`](../blog/PRD.md)。

## 模块概述

笔记是 Nubbi 的核心业务模块。本次重构将数据模型从松散 Mixed 升级为结构化 Schema，为后续 MCP、知识库 RAG、博客发布等能力提供坚实基础。

**重构目标**：
1. 清理死字段，统一数据模型
2. 引入双维度状态管理（认知流程 + 发布开关）
3. 树结构从双字段维护简化为 parentId + hasChildren
4. 标签提升为顶层可索引字段
5. meta 保留灵活扩展但约定标准键名
6. 编辑器输出格式从 HTML 切换到 Markdown

---

## 数据模型

### 最终 Schema

```ts
const noteSchema = new Schema({

  // ═══════════════════════════════════
  // 核心
  // ═══════════════════════════════════
  userId:      { type: String, index: true },
  title:       { type: String, default: 'New Note' },
  content:     { type: String, default: '' },          // Markdown
  author:      { type: String, default: null },

  // ═══════════════════════════════════
  // 树结构
  // ═══════════════════════════════════
  parentId:    { type: ObjectId, ref: 'Note', default: null, index: true },
  hasChildren: { type: Boolean, default: false },

  // ═══════════════════════════════════
  // 状态
  // ═══════════════════════════════════
  status:      { type: String, enum: ['inbox','reading','done','archived'], default: 'inbox' },
  published:   { type: Boolean, default: false, index: true },

  // ═══════════════════════════════════
  // 组织
  // ═══════════════════════════════════
  tags:        { type: [String], default: [], index: true },

  // ═══════════════════════════════════
  // 展示
  // ═══════════════════════════════════
  cover:       { type: String, default: '' },
  password:    { type: String, default: null },
  date:        { type: Date, default: null },          // 内容原始日期

  // ═══════════════════════════════════
  // 灵活元数据
  // ═══════════════════════════════════
  meta:        { type: Mixed, default: {} },

}, { timestamps: true });
```

### 字段变更对照

| 字段 | 旧版 | 新版 | 变更 |
|------|------|------|------|
| `userId` | String, index | 不变 | — |
| `title` | String, default "New Note" | 不变 | — |
| `content` | String (HTML/JSON) | String (**Markdown**) | 格式变更 |
| `author` | — | String, default null | **新增** |
| `parentId` | ObjectId, ref Note | 不变 | — |
| `children` | [ObjectId] | — | **删除** |
| `hasChildren` | — | Boolean, default false | **新增** |
| `status` | (无 schema 定义) | enum inbox/reading/done/archived | **新增（规范化）** |
| `published` | — | Boolean, default false | **新增** |
| `tags` | (meta.tags / 顶层混乱) | [String], index | **规范化到顶层** |
| `type` | (无 schema，仅 client 硬编码) | — | **删除** |
| `watched` | Number | — | **删除** |
| `like` | Number | — | **删除** |
| `cover` | String | 不变 | — |
| `password` | String, default null | 不变 | — |
| `date` | Date, default Date.now() | Date, **default null** | 语义变更 |
| `meta` | Mixed | Mixed（标准键名约定） | 保留灵活 |
| `createdAt` | timestamps | timestamps | — |
| `updatedAt` | timestamps | timestamps | — |

### 标准 Meta 字段约定（不在 Schema 层强制）

```
通用：
  source_url:  string     原始链接
  language:    string     语言代码（zh/en/ja...）

Video：
  duration_min: number    视频时长（分钟）
  channel:      string    频道名

Book：
  isbn:              string   ISBN
  publisher:         string   出版社
  publication_year:  number   出版年份
  page_count:        number   页数

博客发布：
  slug:     string     URL 别名
  excerpt:  string     摘要（用于列表卡片）

自定义：
  _xxx:     any        用户自定义字段（_ 前缀区分）
```

---

## 状态流转

```
┌──────────────────────────────────────────────────┐
│              status（认知处理流程）                 │
│                                                  │
│   inbox ──→ reading ──→ done ──→ archived        │
│   待处理     处理中      已内化      归档          │
│     │                                              │
│     └────────────────→ archived（直接归档）         │
│                                                  │
│   触发方：                                        │
│   inbox    ← Agent (ingest_url)、用户新建         │
│   reading  ← 用户打开编辑（自动切换）               │
│   done     ← 用户手动标记                          │
│   archived ← 用户手动或自动（x天不活跃，未来可配置）  │
└──────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────┐
│           published（发布开关）                     │
│                                                  │
│   false ───────────────────→ true                │
│   私有/草稿                   公开/已发布           │
│                                                  │
│   触发方：                                        │
│   false → true  用户主动发布                       │
│   true  → false 用户取消发布                       │
└──────────────────────────────────────────────────┘
```

两者独立。常见组合：
- `inbox + false` — Agent 刚收进来
- `reading + false` — 正在写
- `done + false` — 私人笔记，已消化
- `done + true` — 已发布的博客文章

---

## 编辑器方案

**保留 Tiptap**，输出格式切换为 Markdown。

实现方式：
- 使用 `@tiptap/extension-markdown` 或自定义 serializer
- 编辑器内部仍使用 ProseMirror JSON 状态
- 保存时序列化为 Markdown 字符串
- 加载时从 Markdown 解析回 ProseMirror 状态

现有 Tiptap 自定义 extension 大部分兼容：
- `slash-command` — 保留
- `image` — 保留（上传到 GitHub 图床）
- `code-block` — 保留
- `FormatBubbleMenu` — 保留

### 笔记文档排版

- 新建弹窗与完整编辑页共用一条居中的阅读列，桌面常规正文最大宽度 760px，分栏模式继续使用宽版。手机页保留两侧留白，标题、标签与正文共享左边界。
- 封面位于阅读列上方，横向铺满笔记内容区或弹窗内宽，图片居中裁切。沿用桌面 30vh（180–280px）、手机 24vh（140–220px）的高度；无封面时从标题开始。标题使用系统字体与 600 字重，桌面最大 38px、手机 28px，长标题自动折行，存储仍为单行文本。标题常态与聚焦时均无边框，使用插入光标指示编辑位置。
- 已选标签在标题下方独占一行，可随数量换行，单个过长名称省略。标签使用系统字体，13px 字号、18px 行高、500 字重，桌面标签高 24px，触屏移除操作保留 44px 热区。缺少封面或标签时，桌面和新建弹窗另起操作行；手机完整页沿用更多菜单。
- 正文以 16px 系统字体、28px 行高阅读。段落之间约 8px，标题之前额外留白，标题之后收紧；同一列表各项紧凑，引用、表格、图片和代码块与相邻正文有清晰间隔。窄屏表格、公式与代码在块内滚动。

### 正文区块选择与拖动

- 完整笔记页和新建弹窗共用正文编辑器。桌面六点手柄与正文首行对齐，图标 16px、命中区 32px；悬停、按下和键盘焦点沿用 Sidebar 工具按钮。触屏与只读预览隐藏手柄。
- 列表项手柄位于当前层级的圆点或序号左侧，整个命中区避开标记；多位序号也要留出间距。纵向仍对齐当前项首行，拖动目标为该列表项。
- 单击手柄选中对应整块，拖动手柄移动同一个区块，列表项可单独移动。拖动期间原块保留位置并淡化，在合法块间落点显示 2px 主题色线，缩进和宽度跟随实际插入层级。靠近文档滚动区域上下边缘时随拖动滚动，取消拖动保留原顺序。
- 普通文字划选按字符高亮。手柄选块、分级全选快捷键的当前块与全文选块共用样式：文本块浅色底纹，图片、表格和代码块细轮廓。点击正文恢复光标编辑；选区与拖动提示仅用于编辑视图。

---

## API 变更

### `POST /note/create`

```ts
// 旧 Zod
z.object({
  title: z.string(),
  content: z.string().optional(),
  parentId: z.string().nullable().optional(),
  meta: z.record(z.any()).optional(),
})

// 新 Zod
z.object({
  title: z.string().min(1).max(200).default('New Note'),
  content: z.string().default(''),
  parentId: z.string().nullable().default(null),
  status: z.enum(['inbox','reading','done','archived']).default('inbox'),
  published: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  author: z.string().nullable().default(null),
  date: z.union([z.string(), z.number()]).nullable().default(null),  // ISO string or timestamp
  cover: z.string().default(''),
  meta: z.record(z.any()).default({}),
})
```

### `PUT /note/content`

```ts
// 不变（仍然 noteId + content），content 格式变为 Markdown
z.object({
  noteId: z.string().min(1),
  content: z.string(),
})
```

### `PUT /note/properties`

```ts
// 旧 Zod
z.object({
  noteId: z.string().min(1),
  title: z.string().optional(),
  tags: z.array(z.string()).optional(),
  status: z.enum(["Draft", "Published", "Archived"]).optional(),
  parentId: z.string().nullable().optional(),
  meta: z.record(z.any()).optional(),
  cover: z.string().optional(),
})

// 新 Zod
z.object({
  noteId: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  status: z.enum(['inbox','reading','done','archived']).optional(),
  published: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  author: z.string().nullable().optional(),
  date: z.union([z.string(), z.number()]).nullable().optional(),
  parentId: z.string().nullable().optional(),  // 移动笔记
  cover: z.string().optional(),
  meta: z.record(z.any()).optional(),
})
```

### 新增 `PUT /note/publish`

快捷发布/取消发布：

```ts
// POST body
z.object({
  noteId: z.string().min(1),
  published: z.boolean(),
})

// 等同于 PUT /note/properties { published: true/false }，但语义更清晰
```

### 移动笔记：`parentId` 变更时的 hasChildren 维护

```
操作：PUT /note/properties { noteId: A, parentId: B }
  
  → 查找 A 的旧 parentId (oldP)
  → 设置 A.parentId = B
  → 检查 oldP 是否还有其他子节点
    ├─ 无 → oldP.hasChildren = false
    └─ 有 → 不变
  → B.hasChildren = true（如果是 null 则跳过）
```

### 删除笔记：hasChildren 维护

```
操作：DELETE /note/delete { noteId: A }

  → 查找 A.parentId (P)
  → 递归删除 A 及所有后代
  → 检查 P 是否还有其他子节点
    ├─ 无 → P.hasChildren = false
    └─ 有 → 不变
```

### 查询端点

常规查询端点保持原有调用方式；侧边栏首次通过 `GET /note/roots` 加载根节点，展开节点时通过 `GET /note/children` 按父节点加载直属子节点。`GET /note/all` 仅供笔记库和按需打开的目标选择器使用，不参与侧边栏常驻数据流。

`GET /note/trash` 统一改用 `limit/offset`，返回 `{ items, total, count, limit, offset, hasMore, nextOffset }`。其余查询返回的字段集合更新（新增 status/published/tags/author/hasChildren，移除 children/watched/like）。

---

## 服务端变更清单

### Model
| 文件 | 变更 |
|------|------|
| `server/app/models/note.ts` | 完整重写 Schema |

### Controller
| 文件 | 变更 |
|------|------|
| `server/app/controller/note/create.ts` | 新增字段支持；创建子笔记时更新父节点的 hasChildren；移除旧 `stripSummaryFromMeta` 逻辑 |
| `server/app/controller/note/update.ts` | `updateNoteMeta` 新增字段支持；新增 `moveNote` 含 hasChildren 双向维护；移除 `addWatchs`/`addLikes` |
| `server/app/controller/note/delete.ts` | 删除后更新父节点 hasChildren |
| `server/app/controller/note/list-query.ts` | 详情、列表、最近、根节点和回收站查询 |
| `server/app/controller/note/hierarchy-query.ts` | 祖先、直属子节点和移动目标校验 |
| `server/app/controller/note/search-query.ts` | 标题搜索和路径标签生成 |

### Route
| 文件 | 变更 |
|------|------|
| `server/app/routes/note/` | 类型化路由声明、权限动作和请求 Zod Schema |

### Middleware / 其他
| 文件 | 变更 |
|------|------|
| `server/app/routes/utils.ts` | 不变 |

---

## 客户端变更清单

### API 层
| 文件 | 变更 |
|------|------|
| `client/src/api/note.ts` | 重定义 `Note` 接口（移除 children/watched/like，新增 status/published/tags/author/hasChildren）；更新 `updateNoteProperties` 参数类型；`newNote()` 默认值更新；新增 `publishNote()` |

### 类型层
| 文件 | 变更 |
|------|------|
| `client/src/lib/note/types.ts` | `NotePropertiesInput` 更新；`UpdateNotePropertiesVariables` 更新 |

### 编辑器
| 文件 | 变更 |
|------|------|
| `client/src/components/editor/tiptap/index.tsx` | 接入 Markdown serializer；保存时输出 MD，加载时解析 MD；保留现有 extension |
| `client/src/components/editor/tiptap/extensions/*` | 不变（image/slash-command/code-block 兼容） |

### Meta 面板（完全重写）
| 文件 | 变更 |
|------|------|
| `client/src/views/note/NoteMeta.tsx` | 重写为动态面板（见下方设计） |

### 其他页面组件
| 文件 | 变更 |
|------|------|
| `client/src/views/note/index.tsx` | 适配新 Note 接口；published 开关位置 |
| `client/src/views/note-library/components/NoteLibraryRow.tsx` | 列表行显示 status badge、tags、published 标记 |
| `client/src/views/note/NoteBreadcrumb.tsx` | 适配新接口 |
| `client/src/views/note-library/index.tsx` | 新增 status/published 过滤；适配新 Note 类型 |
| `client/src/views/note-library/components/NoteLibraryTable.tsx` | 列定义更新 |
| `client/src/views/note-library/components/NoteLibraryToolbar.tsx` | 新增 status 过滤下拉；published 过滤 checkbox |
| `client/src/lib/note/library.ts` | 适配新类型 |
| `client/src/views/note-library/hooks/useNoteLibraryController.ts` | 适配新接口 |

### 侧边栏
| 文件 | 变更 |
|------|------|
| `client/src/components/layout/sidebar/NoteMenu/NoteTree.tsx` | 展开时按 `parentId` 查询直属子节点并递归渲染；删除当前笔记或其祖先成功后返回主页 |
| `client/src/components/layout/sidebar/NoteMenu/index.tsx` | 只查询根节点并处理树根的加载、错误和空状态 |

### 状态管理
| 文件 | 变更 |
|------|------|
| `client/src/store/atom/note/noteAtom.ts` | Jotai 保留展开节点等 UI 状态；`allNotesAtom` 仅服务笔记库和按需目标选择器 |
| `client/src/store/atom/note/noteMutationAtom.ts` | 创建时将新笔记置于所属目录顶部，按同一 ID 接收服务端结果，避免刷新时从末尾跳到开头。移动、删除只乐观更新来源和目标树列表，成功后刷新活跃树分支 |
| `client/src/lib/note/cache.ts` | 详情缓存与指定父节点的树列表按职责更新；最近、全部列表和祖先路径通过失效刷新 |
| `client/src/lib/note/keys.ts` | 根节点和直属子节点使用统一 tree Query Key 前缀；Note Query Key 不包含用户 ID |
| `client/src/lib/note/hierarchy.ts` | 仅处理标题、排序和已加载节点的移动目标校验，不保存完整树副本 |
| `client/src/components/layout/sidebar/hooks/useDeleteNote.ts` | 统一侧边栏菜单与拖入回收站的删除后导航 |

---

## NoteMeta 动态面板设计

### 标签选择器实现边界（2026-11-06）

- `components/note/document/Select` 服务 NoteTags 与 NoteMeta 的多选标签，值和变更回调统一使用 `string[]`；移除没有调用方的单选模式及字符串 / 数组转换，不把无效输入静默替换为空标签。
- 标签显示样式由标签值统一生成，已选标签直接使用同一生成规则，不重复查找选项并重建兜底对象。保留新建、删除、搜索、键盘导航、选中顺序及原有更新请求。

### 设计思路

Meta 面板支持三类字段，按不同策略渲染：

**1. 顶层字段（固定渲染）**

直接在面板顶部显示，固定布局：

| 字段 | 控件 | 说明 |
|------|------|------|
| `title` | 文本输入 | 笔记标题，已有独立组件 |
| `author` | 文本输入 | 作者 |
| `date` | 日期时间输入 | 内容原始日期 |
| `status` | 下拉选择（inbox/reading/done/archived） | 状态选择 |
| `published` | 开关 | 发布开关 |
| `tags` | 多选标签（可新建） | 自由标签，自动补全 |
| `cover` | 上传 + 预览 | 封面图片 |

**2. 标准 Meta 字段（按 key 渲染）**

遍历 `STANDARD_META_SCHEMA`，只渲染 meta 中有值的标准字段：

```ts
const STANDARD_META_SCHEMA: MetaFieldDef[] = [
  { key: 'source_url',    type: 'url',      label: '来源链接',  icon: Link },
  { key: 'language',      type: 'select',   label: '语言',     icon: Globe, options: ['zh','en','ja'] },
  { key: 'slug',          type: 'text',     label: 'URL 别名',  icon: Hash },
  { key: 'excerpt',       type: 'textarea', label: '摘要',     icon: FileText },
  { key: 'duration_min',  type: 'number',   label: '时长(分钟)', icon: Clock },
  { key: 'channel',       type: 'text',     label: '频道',     icon: Video },
  { key: 'isbn',          type: 'text',     label: 'ISBN',    icon: Book },
  { key: 'publisher',     type: 'text',     label: '出版社',    icon: Book },
  { key: 'publication_year', type: 'number', label: '出版年份',  icon: Calendar },
  { key: 'page_count',    type: 'number',   label: '页数',     icon: BookOpen },
];
```

- **未填值的字段默认隐藏**，点击「+ 添加属性」下拉选择要添加的标准字段
- 已填值的字段正常显示，每行展示 label + 对应控件
- 清空值后字段恢复隐藏

**3. 自定义字段（_ 前缀）**

- 点击「+ 自定义字段」弹出小表单：key（输入）、type（下拉：text/number/date/url/textarea/switch）
- 已添加的自定义字段以 `key: value` 行展示，控件类型由添加时选的 type 决定
- 每行右侧有删除按钮（x），删除后同时从 meta 中移除
- 自定义字段始终显示（不隐藏），否则用户找不到

### 交互布局

```
┌─────────────────────────────────┐
│ 属性                            │
│                                 │
│ 作者      [________________]    │  ← 顶层字段
│ 日期      [📅 2026-06-10   ]    │
│ 状态      [done       ▾    ]    │
│ 发布      [====○]              │
│ 标签      [AI] [RAG] [+添加]   │
│                                 │
│ ── 元数据 ──────────────────── │
│                                 │
│ 🌐 来源链接                     │  ← 标准 meta（有值）
│ [https://example.com/...    ]   │
│                                 │
│ 📝 摘要                         │
│ [本文介绍了 RAG 架构的...   ]   │
│                                 │
│ ── 自定义 ──────────────────── │
│                                 │
│ _reading_time: 15         [×]   │  ← 自定义字段
│ _difficulty: 中级         [×]   │
│                                 │
│ [+ 添加标准属性] [+ 自定义字段]   │
└─────────────────────────────────┘
```

---

## 数据迁移

### 结论：不需要迁移

用户确认现有笔记内容已经是 Markdown 格式。只需要处理 Schema 字段变更：

```ts
// 一次性迁移脚本（未纳入仓库，执行后即删除）

// 1. 为所有笔记设置默认值
await Note.updateMany({}, {
  $set: {
    status: 'done',        // 旧笔记默认 done（已消化）
    published: false,
    hasChildren: false,
    author: null,
    date: null,
  },
  $unset: {
    children: '',          // 删除旧 children 数组
    watched: '',
    like: '',
  }
});

// 2. 如果旧版 tags 存在 meta.tags 中，迁移到顶层
const notes = await Note.find({ tags: { $exists: false } });
for (const note of notes) {
  if (note.meta?.tags && Array.isArray(note.meta.tags)) {
    note.tags = note.meta.tags;
    delete note.meta.tags;
    await note.save();
  }
}

// 3. 重建 hasChildren
//    找到所有有子节点的 note，设置 hasChildren = true
const parents = await Note.distinct('parentId', { parentId: { $ne: null } });
await Note.updateMany(
  { _id: { $in: parents } },
  { $set: { hasChildren: true } }
);

// 4. 日期处理
//    date 字段从"创建时 Date.now()"变为"内容原始日期"
//    旧值不准确，设为 null
await Note.updateMany({}, { $set: { date: null } });
```

---

## 实施顺序

按依赖关系排序，最小可验证单元：

### 第 1 步：Model + 迁移（服务器端基础）
1. `server/app/models/note.ts` — Schema 重写
2. 一次性迁移脚本（未纳入仓库）— 数据迁移
3. 执行迁移 → 验证数据完整性

### 第 2 步：Controller + Route（服务器端 API）
4. `server/app/controller/note/create.ts` — 含 hasChildren 维护
5. `server/app/controller/note/update.ts` — 移动 + 属性更新
6. `server/app/controller/note/delete.ts` — 含 hasChildren 清理
7. `server/app/controller/note/*-query.ts` — 查询适配
8. `server/app/routes/note/` — Zod 更新

### 第 3 步：客户端 API 层
9. `client/src/api/note.ts` — 类型 + 函数更新

### 第 4 步：编辑器 Markdown 适配
10. Tiptap serializer — 保存输出 MD，加载解析 MD
11. 验证：新建/编辑/保存 → 数据库存的是 Markdown

### 第 5 步：Meta 面板
12. `client/src/views/note/NoteMeta.tsx` — 重写
13. `client/src/views/note-library/components/NoteLibraryRow.tsx` — 适配
14. `client/src/views/note/index.tsx` — 适配

### 第 6 步：侧边栏
15. `NoteTree.tsx` — hasChildren 适配
16. `client/src/components/layout/sidebar/NoteMenu/index.tsx` — 适配

### 第 7 步：笔记库
17. `NoteLibrary.tsx` + 子组件 — status/published 过滤
18. `lib/note/` 与对应页面内部文件 — 类型 + 逻辑适配

### 第 8 步：状态管理 + 缓存
19. `noteAtom.ts` + `cache.ts` — 适配

### 第 9 步：端到端验证
20. 全流程回归测试

---

## 验收标准

- [ ] 新建笔记，所有字段（status/published/tags/author/date/meta）可正确写入和读取
- [ ] 移动笔记到新父节点，旧父节点和新父节点的 hasChildren 正确更新
- [ ] 删除最后一个子笔记，父节点 hasChildren 变为 false
- [ ] 删除有子笔记的节点，递归删除全部后代
- [ ] 当前笔记或其祖先删除成功后返回主页，删除失败时保留当前页面
- [ ] 编辑器保存后，content 字段存储的是 Markdown 格式文本
- [ ] 编辑器加载 Markdown 内容，正确渲染为富文本
- [ ] NoteMeta 面板显示所有有值的标准字段 + 自定义字段
- [ ] 自定义字段可添加、编辑、删除
- [ ] 侧边栏首次只请求根节点，展开节点时按需请求直属子节点，重复展开优先复用 Query Cache
- [ ] 笔记库可按 status、published、tags 过滤
- [ ] 旧笔记迁移后 status=done, published=false，内容不受影响
- [ ] API 返回的 Note 对象不包含 children/watched/like 字段

---

## 依赖关系

- 被 **knowledge-base Phase 2**（MCP Server 依赖规范化 Note 接口）
- 被 **knowledge-base Phase 3**（embedding 依赖 Markdown 内容 + status 过滤）
- 被 **博客系统**（published + slug + excerpt）

## 移动端行为

- 笔记库在 `768px` 以下由多列表格切换为单列记录；点击记录打开笔记，选择由显式复选框完成。
- 筛选、排序和批量操作折叠为适合触控的紧凑工具栏，所有关键操作均不依赖 hover。
- 笔记详情取消固定最小宽度，标题、封面、标签和正文按单列排版；Markdown 分屏模式在移动端改为源码/预览单面板切换。
- 移动端隐藏悬浮目录，编辑器浮层和工具条必须限制在可视区域内。

---

## MCP 与回收站补充

### MCP 写入边界

- MCP Agent Token 可读取当前用户全部未删除及回收站笔记。
- MCP 创建的笔记强制 `source=agent`、`status=inbox`、`published=false`。
- MCP 只可修改、移动、归档、软删除和恢复 `source=agent` 的笔记；普通用户笔记只读。
- MCP 不可修改 `source`、发布笔记或永久删除笔记。
- Agent 子树含普通用户后代时，移动、删除和恢复整棵子树均拒绝，避免越权级联。
- MCP 正文写入使用 `contentRevision`；属性和结构写入使用 `updatedAt` 做冲突检测。
- 当前 Note 页面仅由管理员操作，服务端不为树结构变更增加 Mongo 租约锁，也不返回锁竞争 409；调用方按正常交互顺序发起结构写操作。
- 人工回收站通过 `GET /note/trash` 的统一 `limit/offset` 契约分页读取；响应为 `{ items, total, count, limit, offset, hasMore, nextOffset }`。客户端依赖 `hasMore/nextOffset` 合并完整结果后再判断父子层级，避免截断导致错误启用子节点恢复。

### 回收站页面

- 路由 `/note-trash`，从侧边栏 Note 区域进入。
- 树形展示被删除的笔记，支持标题搜索与来源筛选。
- 支持单项/批量恢复；父节点仍在回收站时不能单独恢复子节点。
- 支持人类永久删除，必须二次确认；MCP 不暴露 purge 能力。
- 永久删除笔记子树前创建持久化 purge 任务，再依次删除 Note 与 Summary；
  任一步骤失败都可用同一根笔记 ID 续做，完成前禁止恢复任务内节点。
