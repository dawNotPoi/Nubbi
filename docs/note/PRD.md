# 笔记模块 PRD（重构版）

## 标签展示一致性（2026-11-22）

同一账号内，去除首尾空白后的完整名称就是标签的唯一业务 ID。名称在创建时确定，之后只读。笔记直接按名称引用标签。命中已有名称时，选择器展示已有项并沿用其颜色，隐藏同名创建入口；本篇已经使用的标签显示为已选，每篇笔记只关联一次。只有目录中没有同名标签时才提供创建入口，并在首次创建时分配颜色。

笔记编辑器、首页、笔记库和标签筛选共用 NoteTag。八组配色和标签尺寸在 theme.css 中维护。标签以小圆角（4px）、低饱和底色和同色系深字呈现，高 24px，水平内边距 8px，字号 13px、行高 18px、字重 600。默认展示只用标签名。笔记文档标签栏及其选择面板使用大一号的标签：高 28px，水平内边距 10px，字号 15px、行高 20px。

编辑器沿用标签自身的底色和文字。悬停和按下时在当前底色上逐级加深，松开后恢复。候选列表仅用整行背景表示状态：已选行保持浅灰底，键盘定位在对应行底色上叠加轻微焦点色。桌面编辑行聚焦时强调底部分隔线，手机搜索框聚焦时强调底色和搜索图标。

桌面编辑态把已选标签和无独立边框的输入框放在同一浅底区域。输入框紧跟最后一枚可见标签，与标签共用一行。标题下的默认展示按阅读列实际宽度顺序排布，最多三行；超过时行末显示可展开的省略号。编辑态的已选标签沿用文件路径的折叠规则：最多四枚全部展示，超过四枚时展示首枚和末两枚，中间通过可展开的省略号菜单访问；短名称优先完整显示，长名称共享剩余宽度并在末尾省略。编辑行过窄时将更多标签收入省略号菜单，给可见名称和输入框留足空间。默认按「本篇已选」「可添加」分组，列表仅显示分组名；输入时展示匹配项和可用的创建项。操作提示固定在候选列表下方的页脚。候选项用同一彩色标签展示，整行可点击，已选行使用浅暖灰底。

连续切换时，标题标签和列表行即时显示最新选择。选中或取消候选项时保留列表滚动位置；修改搜索词时从首条匹配项开始。同篇笔记按操作顺序保存标签，成功回包只确认对应操作；最后一次保存失败时恢复最近成功保存的选择并提示。

手机标签抽屉按视口确定高度。搜索框固定在已选标签和候选列表上方，筛选和连续勾选时保持原位；浏览候选时只在主动进入搜索框后唤起键盘。方向键只滚动候选列表，长按回车只选择一次，中文输入法确认候选词时保留当前标签选择。

首次创建标签或随笔记保存新标签时，服务端根据标签名称自动分配并保存色组键。色组为天蓝、翠绿、琥珀、紫、玫瑰、橙、青、黄绿。创建预览和无色组的历史标签共用相同分配规则，复用已有标签沿用其保存的颜色。笔记继续保存标签名数组，客户端通过 `GET /tag/list?includeColor=1` 批量读取名称和色组；默认列表与 MCP 继续返回标签名。

## 笔记库与编辑页导航

桌面笔记库使用轻目录。工作区页头保留标签管理、Markdown 导入和新建笔记，创建成功后直接打开新笔记。常驻搜索框支持 `/` 聚焦、Esc 清空，输入或打开浮层期间保留原有键盘行为。工具栏右端依次为筛选、排序和回收站。状态、发布状态与标签合并到一个筛选浮层，已选条件可以逐个移除或一起清除，保留搜索词和排序。

目录不设表头，根级笔记之间用细线分组，子笔记缩进并用引导线关联父级。折叠时提示直属子笔记数量。标题旁展示发布标记和至多两个标签，其余用数量及提示呈现。名称列空间有限时先省略长标题，放不下标签时改为显示标签总数，悬停查看完整名称。状态色点、状态名称与修改时间右对齐，窄桌面将辅助信息移到标题下方。点击箭头展开或收起，点击标题打开笔记，按 F2 或通过行末菜单原位重命名，回车或失焦保存，Esc 取消。行末菜单还可移动或移入回收站。移动面板打开时聚焦搜索框，Tab 在面板内切换。搜索框按回车选择列表中实际显示的首个目标，输入法选词期间不提交。在整个面板内都可按 Esc 取消，保留已有选择并将焦点退回操作入口。搜索结果可以回到目录定位。空库可新建，搜索或筛选无结果可清除条件。

点击文档图标或行内空白切换选择。鼠标经过或键盘聚焦时，仅当前行用复选框原位替代文档图标。只有实际选中的行常驻勾选。部分选中的父级保留原图标，鼠标经过或键盘聚焦时显示浅色半选，辅助技术可随时读取半选状态。其余行保留原图标与布局。选择父级包含所有后代，取消子级同时解除覆盖它的祖先整组选中，保留其他已选项。半选父级不参与提交。列表刷新时移除已离开当前库的选择。恢复或移入的新子笔记不自动加入原有选择，对应的父级解除整组选中。底部批量栏独占一行，目录独立滚动，首次勾选时保持该行可见。显示已选总数和其中未显示的数量，支持全选当前结果及其子笔记、移动、移入回收站、取消选择。切换筛选或折叠目录保留选择，Esc 可退出选择。目录中移入回收站先确认实际影响范围。批量移动或回收部分成功后，保留未完成项供重试，已成功的笔记不重复提交。桌面笔记库和侧栏移入成功后，在全站通知中提供「查看回收站」入口。

手机保留「最近 / 目录」、独立搜索、筛选抽屉与选择模式。完整编辑页使用中文发布和保存状态，桌面路径可返回笔记库。

手机筛选抽屉将短选项并排显示，打开时读取当前条件。更改排序、状态、发布范围和标签只修改草稿，「重置」只恢复草稿默认值，「应用」一次提交并保留搜索词。直接关闭或下滑放弃草稿。桌面正文目录位于阅读列右侧，悬停或键盘聚焦均可查看标题，收起时键盘跳过隐藏面板。

## 笔记库标签管理

「多选」支持逐项勾选和全选当前搜索结果，修改搜索词保留已选标签。批量改色和删除作用于全部勾选项，删除前显示本次范围并统一确认；部分失败时保留失败项供重试。搜索框聚焦时保留可见焦点，选中的文字使用有对比度的前景与底色，列表选中行使用独立的浅底和勾选标记。

桌面笔记库标题栏和手机笔记库工具栏提供「标签管理」，分别打开对话框和底部抽屉。目录列出当前账号的全部标签，包括尚未用于笔记的标签以及历史笔记中的标签。输入名称可搜索，名称去除首尾空白后与现有标签不重复时可新建，创建上限沿用 50 个字符。

标签名创建后只读。管理面板可从现有八种色组中选择新颜色，保存后笔记、首页与筛选器共用新颜色。通过确认删除可同时移除目录项和本账号所有笔记（含回收站）上的该标签，并清理笔记库中对应的筛选条件。

## Sidebar 目录操作（2026-11-22）

目录行平时只显示笔记图标和标题。所有笔记均可悬停并点击箭头展开，右侧同时浮现「创建子笔记 / 删除笔记」两个浅灰图标按钮。根目录为空时用「创建第一篇笔记」直接进入根级创建流程。展开时读取直属子笔记，首次等待时显示加载状态，成功且列表为空时在下一层显示浅灰静态行「还没有子笔记哦」，尺寸和标题对齐方式与同层笔记一致，无背景和操作，失败时显示重试入口。创建首篇或移除最后一篇子笔记后，同一展开位置随列表更新。操作区不预留空间，使用当前行底色覆盖标题右侧，不挤压标题，不新增键盘显隐交互。新建仍由目录节点传入初始存放位置，工作区持有同一个草稿弹窗，保留保存与取消行为。根级创建在「我的笔记」标题旁使用纯图标按钮；侧栏标题保留链接导航，拖动由笔记树统一处理，避免浏览器拖出链接。回收站常驻入口移到笔记库，仅拖动笔记时在账号区上方显示「移入回收站」落点，保留原拖放和删除业务语义。视觉与尺寸以 UI 重构方案 Phase 4 完整版本为准。

侧栏根目录和每个展开目录均按创建时间倒序显示，同一时间按笔记 ID 倒序。新建笔记提交时即排在同层顶部，保存成功后使用服务端创建时间；后台重新加载和手动刷新采用相同顺序。

## 新建笔记弹窗

首页与侧栏共用的新建笔记弹窗省略右上角关闭按钮，保留点击遮罩和 Escape 关闭。弹窗按视口确定高度，顶部的存放位置和「在完整页面中打开」工具栏固定。弹窗与完整笔记页共用文档布局：封面独立铺满上方，标题、标签和正文共用下方的滚动区。空草稿和短文档没有滚动条，内容超过该区可用高度时才纵向滚动。弹窗内的封面与标签写入同一篇草稿，打开完整页面后继续编辑。

桌面弹窗按可用高度定宽，首选宽高比为 4∶3，高度取 86dvh 与 48rem 中较小值；宽度受视口两侧留白约束，窄窗口优先保留编辑高度。手机沿用全宽底部抽屉。

## 客户端目录归属（2026-12-16）

侧栏与笔记库保留各自的展开范围。侧栏用 Jotai 维护展开 ID 集合，树节点只订阅自身是否展开，点击和拖放共用写入规则。标签组件按名称订阅自己的颜色，已挂载的组件持有对应派生 atom，卸载后不在全局逐个缓存节点与标签。

标签管理由 `views/NoteLibrary/components/LibraryTagManager/` 组合入口、目录、调色板和专用 Hook。调色板显式区分关闭、单标签、已选标签三种状态。保留搜索隐藏的勾选项、删除前确认、保存失败重试与账号切换保护。笔记路径折叠由 `lib/note/breadcrumb.ts` 统一计算，首页和编辑页各自渲染。

路由加载优化：笔记页与 Sidebar 新建笔记弹窗中的编辑器按需加载；弹窗内显示真实加载提示，标题、草稿 controller 和存放位置继续由原组件持有。切换屏幕尺寸不重挂载笔记页。桌面首页与侧栏的草稿弹窗由工作区统一持有，打开期间沿用原弹窗外壳，尺寸和编辑交互随视口变化。即使入口卸载，正文、选区与历史仍保留。切换不改变保存、冲突处理或关闭语义，手机新建入口仍直接进入笔记页。

笔记库入口、列表、工具栏和页面 controller 归入 `views/NoteLibrary/`，回收站面板和原独立页面归入 `views/NoteLibrary/components/NoteTrash/`。完整编辑页的草稿 Hook 和目录导航归入 `views/NoteEditor/`。其中 `components/HeadingToc/` 负责标题导航，标题提取、跳转和阅读位置跟踪由内部 Hook 管理。共享的文档布局、封面上传与标签编辑归入 `components/note/NoteDocument/`，新建草稿弹窗归入 `components/note/CreateNoteDialog/`，目标选择器归入 `components/note/NoteTargetPicker/`。正文编辑器归入 `components/editor/TiptapEditor/`。图片扩展下的 `components/ImageNodeView/` 负责正文图片、来源选择和管理操作，`components/ImageViewProvider/` 管理单篇笔记内共享的大图预览，二者共用缩略图条和已有图片协议。缓存、查询键和层级规则归入 `lib/note/`。详见[目录整理方案](../infrastructure/client-directory-plan.md)。

## 2026-09-28 列表分页

本轮列表参数、返回结构与调用方迁移以[分页方案](../infrastructure/list-pagination-plan.md)为准，覆盖下文冲突的历史数组返回约定；权限与 UI 样式不变。

## 2026-12-19 单篇公开与目录授权

桌面和手机共用「公开发布」控制单篇笔记的 `published`，标记和筛选只表示通用公开状态。新建、复制的笔记均默认私密。公开仅作用于本篇，移动、改标签、修改进度、公开父级或授权目录均不改变任何笔记的公开状态。公开后，获准读取该目录的应用可展示已保存内容，搜索引擎可能收录。关闭即可撤回。单篇编辑和目录操作无需知道下游应用。

公开和撤回只走 `PUT /note/publish`，以服务端成功为准。普通属性请求携带 `published` 时整体返回 400，避免批量更新或旧缓存意外改动公开状态。服务端在写入时检查笔记仍属于本人、未删除，开启时还要求本篇无密码。进入编辑页时重新核对状态。已有密码、无法核对最新状态或正文有未保存内容、冲突时暂不新公开，仍可撤回。按公开状态筛选时平铺全部匹配笔记，保留父路径和定位。手机应用此筛选时从「最近」切到「目录」。

只读开放接口由目录授权密钥访问。提供 `GET /open/notes`（分页、标题或标签搜索、标签筛选、排序）、`GET /open/notes/index`（轻量 ID 和更新时间分页，每次最多 1,000 项）、`GET /open/notes/:id`（单篇正文）。可传 rootNoteId 核对密钥绑定的根，不能改写授权。三者均可用 requiredTag 进一步缩小范围。仅限本人目录下的后代，授权根仅作为容器。遍历只用归属和层级等必要字段，不能读取私密正文。已删除、带密码、跨账号或断开的分支不可遍历，普通私密节点只可作为路径连接，绝不返回其身份或内容。根失效或不匹配时拒绝。任何输出均要求本篇 `published === true`、无密码、未删除，过滤在搜索、计数、分页、返回前执行。公开投影仅供通用消费，允许返回同一可见范围下的直接父标题，未公开父节点不暴露标题和 ID。详情不可见或缺失统一返回 404 和 `PUBLISHED_NOTE_NOT_FOUND`。本节取代旧的匿名公开阅读接口。

## 模块概述

笔记是 Nubbi 的核心业务模块。本次重构将数据模型从松散 Mixed 升级为结构化 Schema，为后续 MCP、知识库 RAG、授权读取等能力提供坚实基础。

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
  status:      { type: String, enum: ['inbox','active','archived'], default: 'inbox' },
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
| `status` | (无 schema 定义) | enum inbox/active/archived | **新增（规范化）** |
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

公开内容：
  slug:     string     URL 别名
  excerpt:  string     摘要（用于列表卡片）

自定义：
  _xxx:     any        用户自定义字段（_ 前缀区分）
```

---

## 状态流转

用户可在三种笔记状态之间切换。创建接口按来源设置初始状态。

| 笔记状态 | `status` | 进入该状态的场景 |
| --- | --- | --- |
| 收件箱 | `inbox` | Agent 创建笔记 |
| 进行中 | `active` | 用户新建笔记，或向收件箱中的笔记写入正文 |
| 已归档 | `archived` | 用户选择归档 |

发布开关 `published` 独立保存。新建笔记默认私有，用户可随时发布或取消发布。归档已发布的文章后，文章仍保持公开。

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
- `image` — 保留。完整页和新建弹窗注入现有图床，独立使用时可只插入图片链接。
- `code-block` — 保留
- `FormatBubbleMenu` — 桌面编辑时保留，触控编辑使用底部格式栏。

### 多设备正文编辑（Phase M4）

- `TiptapEditor` 默认可编辑，`editable={false}` 时仅阅读、选择、复制和预览，不显示编辑工具。默认 `interactionMode="auto"`，宽度不超过 767px、主指针粗略或主输入不支持悬停时使用 `touch`，其余使用 `desktop`。显式模式优先。窗口、指针能力或模式参数变化只切换交互层，保留正文、光标、选区、历史与进行中的上传。
- 完整页和新建弹窗共用宿主适配，分别通过 `onUploadImage` 和 `onNotify` 提供可取消的上传，以及成功、错误、信息和警告提示。未提供上传时只显示链接输入，粘贴或拖入本地图片不写入占位。无提示回调时静默处理。编辑器在独立使用时有默认外观，接入宿主后继承明暗与配色预设。图集 Markdown 兼容已有笔记。
- 标题回车或软键盘换行直接进入正文开头。输入法组合和候选确认期间继续留在标题。正文编辑器尚在加载时，仅在标题仍聚焦时接续这次操作。滑动阅读不主动唤起键盘。
- 触控编辑获得焦点后，单行工具栏吸附在真实可视区底部，避让键盘和安全区，正文末尾留出可滚动的空间。横滑可用撤销、重做、插入 `/`、正文与一至三级标题循环、粗体、斜体、删除线、行内代码、无序与有序列表、引用、代码块、表格、图片、拖动当前块及上下单步移动。右侧固定「收起键盘」。格式操作保留选区和焦点，按钮热区至少 44px。进入单元格后可切换表格工具和格式工具，按行、列提供向前插入、向后插入、删除及单独的删表操作。
- 触控时不挂载桌面手柄、鼠标框选监听和文本或表格浮动菜单。斜杠菜单根据可视区偏移、剩余空间及实际工具栏高度选择上下方向，超高内容在菜单内滚动。代码展开、收起与复制保留 44px 热区，长代码横向滚动。图片的预览、翻页及增删入口与模式一致。

### 标题、正文保存与恢复

`shared/contracts/note.ts` 约定创建、属性更新、祖先路径和正文写入的字段。创建允许携带初始正文，后续只更新改动的属性。详情和恢复接口在目标不存在时可能返回 `null`。正文写入单独约定请求对象与响应。编辑器、mutation 和请求函数直接传递同一份参数。`accepted` 为真时返回已写入的笔记，为假时携带冲突修订号，若目标已不存在则笔记可为空。仍由服务端校验正文与版本号。

新建弹窗与完整编辑页共用同一篇笔记的标题和正文草稿。标题停输 300 毫秒、正文停输 800 毫秒后触发保存；关闭弹窗或切换笔记时立即提交待保存修改。各篇独立，同一篇同时只写一次，只保留每个字段最新的待保存值。打开完整页直接接管当前草稿，创建成功后才能写入。属性回包只确认本次修改的字段。

同一标签页刷新时恢复当前登录会话未确认的标题和正文，兼容旧的正文草稿。只有最新修改均获确认才显示已保存；请求结果不明时保留输入和失败状态，后续保存核对实际结果，即使用户已改回原文。正文沿用服务端修订号，真正的版本冲突保留本地正文，允许继续修改并提供「复制草稿并载入最新版」，复制成功才切换；浏览器拒绝剪贴板访问时可手动备份并确认载入。远端同步不计入本地撤销历史。

### 代码与 Markdown 往返

- 单段文字或行内 Markdown 粘贴到光标处，保留段落上下文；表格单元格内行内代码的连续空格按原文保存。Mermaid 以解析和渲染结果判断错误。
- 当前编辑器内撤销删除上传中的图片时恢复本次导入；离开编辑器时取消进行中的上传。

- 在代码块内粘贴按原文插入，保留缩进、空行和 Markdown 标点。旧式公式由 Markdown 分词时识别，行内代码、缩进代码、引用和列表中的围栏代码均保留字面内容。
- Markdown 文件导入保留正文缩进与行尾，标题按 frontmatter、顶层一级标题、文件名取值；仅移除与笔记标题相同的首个正文标题。
- 打开笔记时沿用原始 Markdown，编辑器初始化时静默完成末尾输入段落的准备，不写入撤销历史。挂载、选中、翻看缩略图和打开预览都不应触发正文保存。合法缩进的围栏与顶格围栏均按代码块加载。
- 代码编辑提供语言选择、折叠、复制、Tab 缩进与 Mermaid 预览。语言选择框使用固定宽度，容纳所有内置语言名称；切换语言时，下拉箭头与复制按钮保持原位。收起时取首个非空行作为摘要。语法着色只用于明确标注且有已注册语法的语言，普通编辑仅重建受影响范围；无语言、未知语言及超过 4,000 个 UTF-16 码元的单块使用等宽纯文本。展开超长的已标注代码块时提示着色已暂停，保留语言及完整编辑、复制和保存能力。

### 笔记文档排版

- 新建弹窗与完整编辑页统一使用所见即所得正文编辑器，共用一条居中的阅读列，桌面正文最大宽度 760px。Markdown 用于存储、粘贴和文件导入。手机页保留两侧留白，标题、标签与正文共享左边界。
- 标题、标签和正文在封面下方一起滚动；无封面时该区域占满文档高度。内容区仅在溢出时显示纵向滚动条，并为占用布局空间的系统滚动条预留宽度。增删内容跨过溢出临界点时，封面保持全宽，标题和正文的宽度、左边界保持稳定。
- 封面位于阅读列上方，横向铺满笔记内容区或弹窗内宽，图片居中裁切。沿用桌面 30vh（180–280px）、手机 24vh（140–220px）的高度；无封面时从标题开始。标题使用系统字体与 600 字重，桌面最大 38px、手机 28px，长标题自动折行，存储仍为单行文本。标题常态与聚焦时均无边框，使用插入光标指示编辑位置。
- 默认态在标题下 12px 展示本篇已选标签，与正文左对齐，间隔 6px，最多三行，超出部分在末尾折叠，长名称省略。已有标签时直接点击任一标签进入编辑态，空态通过「添加标签」进入编辑态，首次点击只打开选择器。缺少封面或标签时，桌面和新建弹窗另起操作行；手机完整页沿用更多菜单。
- 编辑态中，已选标签名称末尾显示 ×，点击整枚标签即可取消本篇关联。候选列表仅以整行浅色背景标示已选，取消后恢复默认底色。方向键导航使用独立焦点轮廓。点击候选行也可切换，已选区同步增减。取消最后一个标签后仍可继续选择，面板及搜索词保留。点击面板和标签区以外的位置或按 Escape 返回默认态，已执行的选择即时生效。搜索框的退格键只编辑搜索词。键盘可执行相同操作，触屏可操作入口保留 44px 热区。
- 桌面完整页和新建弹窗的选择器在标题下原标签组位置展开，顶边与原标签行对齐，宽度随当前阅读列收缩，最大 28rem。打开时聚焦输入框，已选标签可逐项移除。面板内候选列表可滚动，关闭回到标题下的标签栏。手机使用底部抽屉，依次显示搜索框、已选标签和候选列表。
- 正文以 16px 系统字体、28px 行高阅读。段落之间约 8px，标题之前额外留白，标题之后收紧；同一列表各项紧凑，引用、表格、图片和代码块与相邻正文有清晰间隔。窄屏表格、公式与代码在块内滚动。
- 正文单图和图片集主图保留 4px 圆角，图片四周用轻微暖色阴影与正文区分。悬停时阴影保持稳定，键盘聚焦时显示轮廓，选中图片块时用蓝色遮罩覆盖整行。
- 正文图片是占满内容列的可编辑区块。图片居中、等比完整显示，小图保留原尺寸，宽图适配所在列，长图最高占当前视口高度的 70%。点击图片直接预览该张，点击左右留白或操作工具选中整块。整块右上角提供追加和管理入口，桌面悬停、键盘聚焦或选中时显示，手机可直接点按。「更多」提供替换图片、编辑替代文本、复制图片链接和删除图片。新增与替换使用同一来源面板，桌面为块旁浮层，手机为底部 Sheet；「本地上传」与「图片链接」为同时可见、等宽的一级页签。选择文件即上传，链接经确认后应用。替代文本写入标准 Markdown 图片描述，换图保留已有描述；新文件上传成功后才替换已保存的地址。单图与图片集点击后都在当前页打开深色预览。图片默认等比完整显示，左键单击或轻点图片在放大和适应窗口之间切换。图片上显示对应下一次点击动作的加号或减号放大镜。左键或单指按住约 160 毫秒即进入拖动状态，桌面光标立即切为抓手。原始适应尺寸与放大状态均可拖动，松手保持缩放并恢复放大镜；适应窗口时快速左右轻扫仍可切换图片。工具栏仅提供放大或缩小的放大镜图标以及关闭按钮。尺寸适配与预览缩放均为显示行为。
- 同一个图片块支持一张或多张图片。「添加图片」追加，「替换图片」仅替换目标；新增与追加支持多选本地文件或每行一个链接。一次粘贴或拖入多张文件时也组成一组。正文图片集每次显示一张完整主图，使用稳定的展示区域、上一张和下一张以及可横向滚动的缩略图切换，触屏支持左右滑动；共用整行选区与工具。缩略图统一裁切，完整原图保持比例。当前缩略图带选中描边并保持可见，条带边缘渐隐提示可滚动，支持触摸、滚轮、方向键及 Home / End。正文、管理与预览共享当前图片。管理面板默认打开当前图，用缩略图直接切换编辑对象。可在同一面板内更换、移除、调整顺序及原位编辑该图的替代文本。只留一张时恢复单图布局。预览从点击的图片开始，显示当前位置和可点选的缩略图列。桌面可用左右键或侧边箭头翻页，手机在适应窗口时可左右滑动，切换图片后重新适应窗口；Escape 或关闭按钮返回原块。多图 Markdown 在普通图片行外围使用独立行的 `<!-- nubbi:gallery -->` 和 `<!-- /nubbi:gallery -->`。旧笔记中的图片标题与整组图注作为兼容数据随 Markdown 往返保存，正文、管理面板和预览均不展示或编辑图注。单图和相邻的独立图片维持原语义。
- 上传时立即显示本地图片与状态，失败时就地提供重新选择入口。正文图片使用浏览器懒加载和异步解码，有已知宽高时预留比例，尺寸信息仅用于布局。普通输入在当前编辑器没有上传任务时跳过上传清理的全文扫描。Markdown 仍使用标准图片语法。
- 正文表格存为 Markdown 管道表格，首行固定为表头，支持上下插行、左右插列、删除行列及整表。增删首行后以新的首行为表头。正文保留行内格式、列对齐与单元格文字中的竖线；不提供调整列宽、表头列、合并和拆分。粘贴合并表格时内容保留在对应的左上格，其余覆盖位置留空。
- 表格与正文共用阅读列，采用暖灰细分隔线、圆角外框、浅暖表头和中性色图标。单元格使用 14px 字号、22px 行高，表头字重 600。宽表格在块内横向滚动；单元格选区使用浅蓝底色，整表选中使用整行遮罩。行列工具在当前弹窗内按用途分组，窄屏使用可滚动的触控工具栏。

### 正文区块选择与拖动

- 触控可长按正文块或块边缘约 320ms 起拖，等待时位移超过 8px、开始滚动或多指触摸即取消，原生滚动和轻点优先。可先点「拖动当前块」高亮选中块，按住高亮块立即拖动，再次点按工具或触及外部可退出。按钮、输入控件与链接保留原有操作。
- 仅在实际拖动时拦截触摸滑动，支持时短振 12ms。浮起的块摘要跟随手指，原位变淡，用两端带圆点的蓝线标出目标前后边界。距可用滚动区上下边缘 64px 内逐渐加速，键盘和工具栏不计入热区。段落、标题、引用、代码、图片和表格按完整正文块移动，列表项在所属列表内携带子项一起移动。拖动和上下按钮共用合法同级边界，不拆开单元格或列表结构。
- 释放只提交一次重排事务，撤销一次即可恢复。落点未变、移出可投放区、触摸中断、模式切换或期间文档变化时放弃本次拖动，清理高亮和滚动限制，不保存临时状态。

- 完整笔记页和新建弹窗共用正文编辑器。桌面六点手柄与正文首行对齐，图标 16px、命中区 32px；悬停、按下和键盘焦点沿用 Sidebar 工具按钮。触屏隐藏手柄。
- 列表项手柄位于当前层级的圆点或序号左侧，整个命中区避开标记；多位序号也要留出间距。纵向仍对齐当前项首行，拖动目标为该列表项。
- 单击手柄选中对应整块，拖动手柄移动同一个区块，列表项可单独移动。拖动期间原块保留位置并淡化，在合法块间落点显示 2px 主题色线，缩进和宽度跟随实际插入层级。靠近文档滚动区域上下边缘时随拖动滚动，取消拖动保留原顺序。
- 普通文字划选按字符高亮。正文中的 Ctrl+A（macOS 为 ⌘A）在段落、标题、列表、引用和表格文字中按「当前显示行 → 全文」扩大选区，在代码块中按「当前代码行 → 整个代码块 → 全文」扩大选区。第一次只选中光标所在行的内容，自动折行、手动换行和代码换行都作为行边界，换行符保留；空行保持光标。已经用手柄选中区块或选中图片时，下一次按下直接选中全文。手柄选块、全文全选和框选共用半透明蓝色遮罩，覆盖该块当前层级的整行宽度及完整高度，包含图片两侧留白、工具行与列表项标记。框选拖动预览与松手后的范围和样式一致。点击正文恢复光标编辑；选区与拖动提示仅用于编辑视图。
- 正文文字选区跨过粗体、行内代码和标点时，半透明蓝色高亮连续覆盖所选字符。行内代码保留等宽字体、浅底色和左右内边距；选区触及代码哪一端，就将该端内边距纳入遮罩，遮罩上下边缘与同一行的文字选区平齐。仅选中中间字符时，两侧保留原底色。
- 桌面框选起点覆盖标题行起至文章滚动区底部，包括标题行留白、标签行空隙、段落行尾、块间距、两侧及文末空白。按住鼠标左键移动至少 4px 显示半透明选框。从标题文字起拖时，在标题内可划词，拖出标题输入区即可框选正文。正文文字上起拖仍按字符选择；标签、链接、六点手柄、媒体和表格控件保留自身交互。
- 正文阅读列及其左侧 32px 内支持纵向扫选，六点手柄自身仍用于移动。命中嵌套列表项自身的正文时选中该项及其后代，仅扫过子项时按子项选中；拖动预览、松手、复制和删除使用同一范围。表格、图片与代码块可从外部整体框选。标题及标签属于笔记属性；复制和删除框选内容只作用于正文。
- 正文的文字划选与整块选中共用焦点规则。选块时仅显示整块遮罩，划词时仅高亮选中的字符。单击文章留白或将焦点移到编辑器外，文字高亮和整块遮罩一起清除。使用本编辑器的格式工具时保留操作范围，点击正文文字时光标落在点击处。手柄选块和框选共用 Esc 退出选区，恢复附近的文字光标；弹窗内再按 Esc 关闭弹窗。
- 靠近滚动区边缘可跨屏框选，反向收框实时缩减范围。松手保留编辑器选区，可复制、删除与撤销；点击正文或按 Esc 退出。拖动期间只更新可见反馈，每帧至多更新一次，无正文保存或全文节点扫描。性能验收覆盖 1,000 / 5,000 块，目标为框选帧脚本 P95 低于 4ms、首次起拖无超过 50ms 的长任务。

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
  source: z.enum(['user', 'agent']).optional(), // 状态与发布标记由服务端初始化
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
  status: z.enum(['inbox','active','archived']).optional(),
  published: z.never().optional(),
  tags: z.array(z.string()).optional(),
  author: z.string().nullable().optional(),
  date: z.union([z.string(), z.number()]).nullable().optional(),
  parentId: z.string().nullable().optional(),  // 移动笔记
  cover: z.string().optional(),
  meta: z.record(z.any()).optional(),
})
```

### 新增 `PUT /note/publish`

单篇发布和撤回使用独立的请求体。

```ts
// PUT 请求体
z.object({
  noteId: z.string().min(1),
  published: z.boolean(),
})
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
| `client/src/components/editor/TiptapEditor/index.tsx` | 保持同一个编辑器和 Markdown 同步链，公开交互模式、只读、宿主能力与控件类型 |
| `client/src/components/editor/TiptapEditor/model/`、`hooks/` | 模式判定和可视区计算独立于 React，Hook 只管理订阅与同步 |
| `client/src/components/editor/TiptapEditor/components/TouchFormatToolbar/` | 键盘上方的格式、表格工具和块排序入口，按实际遮挡量补偿滚动空间 |
| `client/src/components/editor/TiptapEditor/extensions/*` | 图片、斜杠命令、代码块共用当前模式和宿主能力，保留 Markdown 协议 |
| `client/src/components/editor/TiptapEditor/touchReorder/` | 触控命中、边缘滚动与单事务重排，独立于 React |
| `client/src/components/note/noteEditorAdapter.ts`、`NoteImagePanel.tsx` | 注入上传、格式白名单、通知、语言选择器与图片弹层，缺省时编辑器使用原生选择器和内置链接面板 |
| `client/src/components/note/CreateNoteDialog/`、`createNoteDialogContext.ts` | 工作区持有草稿，首页和目录入口只传入初始存放位置，触发入口可随布局卸载 |

### Meta 面板（完全重写）
| 文件 | 变更 |
|------|------|

### 其他页面组件
| 文件 | 变更 |
|------|------|
| `client/src/views/NoteEditor/index.tsx` | 适配新 Note 接口；published 开关位置 |
| `client/src/views/NoteLibrary/components/NoteLibraryList/NoteLibraryRow/index.tsx` | 列表行显示 status badge、tags、published 标记 |
| `client/src/views/NoteEditor/components/NoteBreadcrumb.tsx` | 适配新接口 |
| `client/src/views/NoteLibrary/index.tsx` | 新增 status/published 过滤；适配新 Note 类型 |
| `client/src/views/NoteLibrary/components/NoteLibraryList/index.tsx` | 目录列表与批量操作 |
| `client/src/views/NoteLibrary/components/NoteLibraryToolbar/index.tsx` | 状态、发布和标签筛选与排序 |
| `client/src/lib/note/library.ts` | 适配新类型 |
| `client/src/views/NoteLibrary/hooks/useNoteLibraryController.ts` | 组合目录、筛选、选择与笔记操作，行组件只接收本行状态与回调 |
| `client/src/views/NoteLibrary/model/noteSelection.ts`、`hooks/useNoteSelection.ts` | 目录和回收站共享勾选规则，各自维护选择范围 |
| `client/src/views/NoteLibrary/model/noteActionScope.ts` | 按顶层笔记去重，按整棵子树计算确认框中的总数与隐藏数 |

### 侧边栏
| 文件 | 变更 |
|------|------|
| `client/src/components/layout/WorkspaceSidebar/components/NoteMenu/NoteTree.tsx` | 展开时按 `parentId` 查询直属子节点并递归渲染；删除当前笔记或其祖先成功后返回主页 |
| `client/src/components/layout/WorkspaceSidebar/components/NoteMenu/index.tsx` | 只查询根节点并处理树根的加载、错误和空状态 |

### 状态管理
| 文件 | 变更 |
|------|------|
| `client/src/store/atom/note/noteAtom.ts` | Jotai 保留展开节点等 UI 状态；`allNotesAtom` 仅服务笔记库和按需目标选择器 |
| `client/src/store/atom/note/noteMutationAtom.ts` | 创建时将新笔记置于所属目录顶部，按同一 ID 接收服务端结果，避免刷新时从末尾跳到开头。移动、删除只乐观更新来源和目标树列表，成功后刷新活跃树分支 |
| `client/src/lib/note/cache.ts` | 详情缓存与指定父节点的树列表按职责更新；最近、全部列表和祖先路径通过失效刷新 |
| `client/src/lib/note/keys.ts` | 根节点和直属子节点使用统一 tree Query Key 前缀；Note Query Key 不包含用户 ID |
| `client/src/lib/note/hierarchy.ts` | 仅处理标题、排序和已加载节点的移动目标校验，不保存完整树副本 |
| `client/src/components/layout/WorkspaceSidebar/hooks/useDeleteNote.ts` | 统一侧边栏菜单与拖入回收站的删除后导航 |

---

## NoteMeta 动态面板设计

### 标签选择器实现边界（2026-11-06）

- 笔记标签使用共享的 SearchableSelect 多选模式，以标签名称数组提交。共享选择器也支持以独立值和显示名表示的普通单选项。笔记组件负责目录、色组、创建权限与属性保存。
- 选择器沿用标签目录中的色组，新建预览使用同一分配规则。鼠标、触屏与键盘均可逐项切换本篇使用状态，保留选中顺序。

### 设计思路

Meta 面板支持三类字段，按不同策略渲染：

**1. 顶层字段（固定渲染）**

直接在面板顶部显示，固定布局：

| 字段 | 控件 | 说明 |
|------|------|------|
| `title` | 文本输入 | 笔记标题，已有独立组件 |
| `author` | 文本输入 | 作者 |
| `date` | 日期时间输入 | 内容原始日期 |
| `status` | 收件箱 / 进行中 / 已归档 | 更新进度，不改变发布状态 |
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
│ 状态      [进行中     ▾    ]    │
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

### 旧版字段迁移记录

以下一次性脚本记录旧版字段约定，其中的 `done` 已停用。当前状态以「状态流转」为准，手机端适配不执行数据迁移。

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
12. `client/src/components/note/NoteDocument/NoteTags.tsx` — 标签编辑
13. `client/src/views/NoteLibrary/components/NoteLibraryList/NoteLibraryRow/index.tsx` — 适配
14. `client/src/views/NoteEditor/index.tsx` — 适配

### 第 6 步：侧边栏
15. `NoteTree.tsx` — hasChildren 适配
16. `client/src/components/layout/WorkspaceSidebar/components/NoteMenu/index.tsx` — 适配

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
- [ ] 从桌面侧栏删除当前笔记或其祖先成功后返回主页。手机详情页移入回收站成功后返回合法来源页或笔记库，取消或失败时保留当前页面
- [ ] 编辑器保存后，content 字段存储的是 Markdown 格式文本
- [ ] 编辑器加载 Markdown 内容，正确渲染为富文本
- [ ] NoteMeta 面板显示所有有值的标准字段 + 自定义字段
- [ ] 自定义字段可添加、编辑、删除
- [ ] 侧边栏首次只请求根节点，展开节点时按需请求直属子节点，重复展开优先复用 Query Cache
- [ ] 笔记库可按 status、published、tags 过滤
- [ ] 在收件箱、进行中、已归档之间切换后，发布开关和笔记正文保持不变
- [ ] API 返回的 Note 对象不包含 children/watched/like 字段

---

## 依赖关系

- 被 **knowledge-base Phase 2**（MCP Server 依赖规范化 Note 接口）
- 被 **knowledge-base Phase 3**（embedding 依赖 Markdown 内容 + status 过滤）
- 供已授权的外部应用按目录只读访问公开笔记（published + excerpt）

## 移动端行为

- 从手机首页搜索入口进入笔记库时，仅消费一次路由状态中的 `openSearch: true`，直接显示并聚焦搜索框。退出后恢复普通列表，刷新或回退不会因旧标记重复打开搜索。常规导航仍进入笔记库浏览态。
- `768px` 以下由 `MobileNoteLibrary/` 展示「最近 / 目录」和独立搜索。浏览时点按打开，长按或行菜单进入多选。选择模式下点行只切换勾选，顶栏全选和取消全选以进入前的最近列表、可见目录或搜索结果为准。选择父笔记仍覆盖子树，移入回收站时确认实际影响范围。选空或取消后回到原列表。
- 从首页、笔记库打开或创建笔记时通过路由状态传递 `mobileReturnTo`。手机返回按钮和确认移入回收站成功后的跳转共用校验过的站内来源，来源缺失或不合法时回到 `/note-lib`。取消或失败时保留当前笔记。
- 笔记详情按单列排版。至少有两个正文标题时顶栏显示目录入口，抽屉中按层级缩进并标出当前章节，点选后收起并滚动到标题。正文上方不悬浮目录按钮，桌面保留悬浮目录。
- 手机「笔记属性」使用现有发布开关和属性更新接口，支持收件箱、进行中、已归档三种状态。无封面可添加默认封面，已有封面可查看、更换或移除。更换复用原有内置图片、链接和上传面板。无论有无标签均可管理本篇标签。移入回收站复用独立危险操作确认，明确子笔记也会移入。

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

- 桌面从笔记库排序右侧打开「笔记回收站」右侧面板，关闭后保留原目录选择、筛选、展开状态与滚动位置。旧链接 `/note-trash` 进入 `/note-lib?trash=1`，手机继续使用原独立页面。
- 手机回收站复用同一控制器，支持标题搜索、刷新和来源筛选。来源在抽屉中暂存，重置后仍需点「应用」。普通行显示来源、删除时间及父级限制，点行或「更多」可恢复、进入多选或发起永久删除。长按也可进入多选，每次全选只覆盖当前可见行。批量操作按顶层去重，单独选中回收站内的子项时禁用恢复并说明原因。单项和批量永久删除均独立确认实际影响范围，失败项保留供重试。
- 面板内独立搜索、筛选来源和刷新，选择范围与桌面目录规则一致。图标、标题、恢复与永久删除对齐在第一行，来源和删除时间或随父级恢复说明排在第二行。恢复、永久删除均用可直接点击的中性图标，提供操作提示和可访问名称，永久删除仅在交互时提示危险色，确认框默认聚焦取消。
- 树形展示被删除的笔记，支持标题搜索与来源筛选。
- 支持单项/批量恢复；父节点仍在回收站时不能单独恢复子节点。
- 支持人类永久删除，必须二次确认；MCP 不暴露 purge 能力。
- 永久删除笔记子树前创建持久化 purge 任务，再依次删除 Note 与 Summary；
  任一步骤失败都可用同一根笔记 ID 续做，完成前禁止恢复任务内节点。
