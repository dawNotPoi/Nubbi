# Note 模块 讨论记录

## [2026-06-14] 第 1 轮：数据模型重构

### 已决策

| # | 决策 | 理由 |
|---|------|------|
| 1 | 删除 `children[]`，只留 `parentId` + 新增 `hasChildren` | children 从未被实际查询使用，双向维护易不一致 |
| 2 | 任何 note 都能当文件夹 | 保持灵活性，无需 Folder/Note 分离 |
| 3 | 状态双维度：`status`(inbox/reading/done/archived) + `published`(boolean) | 认知流程和发布控制独立；published 只是一个开关 |
| 4 | `tags` 提升为顶层 `string[]`，自由创建 | 需要索引和过滤，放 meta Mixed 不可靠 |
| 5 | `date` 保留字段名改语义：内容原始日期（可空）| 对应 Markdown frontmatter 约定俗成的 date |
| 6 | `author` 新增为顶层可选字段 | 博客发布需要，比塞在 meta 里更直观 |
| 7 | 删除 `type`、`watched`、`like` | 文件夹取代 type；社交功能知识库不需要 |
| 8 | `content` 存储 Markdown | 统一格式，方便外部渲染和 embedding |
| 9 | 删除 `contentText` | Markdown 天然就是纯文本，不需要冗余字段 |
| 10 | `summary` 用专用 Summary Model，不放 meta | 已有 `server/app/models/summary.ts` |
| 11 | 编辑器保留 Tiptap，序列化层切换为 Markdown 输出 | 不换编辑器框架，降低迁移成本 |
| 12 | note `_id` 改为服务端生成 | 去掉客户端 bson 依赖，标准化 REST |
| 13 | 新建笔记乐观更新：onMutate 预填 detail 缓存 | 解决新建→跳转时 noteDetailAtom 发 GET 404 的问题 |
| 14 | 创建成功后 `replaceNoteIdInAllCaches(tempId → realId)` + URL replace | 服务端生成 _id 后无缝替换临时 ID |
| 15 | Meta 面板三区布局：顶层固定字段 / 标准 meta(有值才显示) / 自定义字段(_前缀) | 用户指定自定义字段 type 来渲染不同控件 |

### 模型最终形态

```ts
const noteSchema = new Schema({
  // 核心
  userId, title, content(Markdown), author,
  // 树结构
  parentId, hasChildren,
  // 状态
  status(enum: inbox/reading/done/archived), published(boolean),
  // 组织
  tags(string[]),
  // 展示
  cover, password, date(内容原始日期),
  // 灵活
  meta(Mixed),
}, { timestamps: true });
```

共 14 个字段。meta 标准约定：source_url, language, duration_min, channel, isbn, publisher, publication_year, page_count, slug, excerpt, _xxx(自定义)。

### 关键上下文

- 当前分支：`feat/note-model-refactor`
- PRD 已更新：`docs/note/PRD.md`
- 还需讨论：具体实施方案（待用户说开始）
- 已有体系：乐观更新缓存层（`client/src/features/note/model/cache.ts`），Jotai + TanStack Query
- 核心待验证：新建→跳转的场景下 noteDetailAtom 缓存命中；Tiptap 空内容兼容

## [2026-11-27 20:01] 编辑器标签方案复审

用户希望先讨论方案。已明确的视觉偏好包括紧凑小圆角、清晰字重、自动分配标签颜色，以及白底上的轻量悬停和按压。

| 使用场景 | 现状 | 待讨论的方案 |
| --- | --- | --- |
| 首次添加 | 空笔记的添加入口直接写入默认标签 `note` | 打开选择器时不写入；选择已有标签或确认新建时才应用 |
| 搜索与创建 | 输入已有完整名称仍会出现新建入口 | 精确匹配时复用，无精确匹配时展示带色预览的创建项 |
| 移除与删除 | 取消勾选仅影响当前笔记，候选行的叉号会删除整个账号内的同名标签 | 日常选择面板只编辑本篇关联，账号级删除移入明确的管理操作 |
| 展示与交互 | 标签色、候选行高亮、已选标记同时出现，静态标签也订阅账号颜色目录 | 标签呈现身份色，行背景呈现悬停或按压，勾表示已选；静态页面优先随笔记取得所需色组 |

建议先评审空笔记添加、复用、创建和从本篇移除这四个场景。改色入口和管理操作的位置待确认。

已确认同一账号内同名标签必须复用。搜索命中完整名称时仅提供已有项，保留颜色；已关联到本篇的标签显示勾选。此项已写入笔记 PRD。

编辑器多选面板只处理本篇使用哪些标签，取消最后一篇笔记的勾选也保留标签定义。建议用同一行完成勾选和取消，面板保持打开以便连续选择，搜索框的退格键只编辑搜索词。

已确认标签名称是账号内唯一的业务 ID，创建后只读。笔记继续按名称关联，颜色属于标签的展示属性。改名及单独引入标签关联 ID 的建议已撤回。

交互分默认展示与编辑两态。默认态首次点标签只打开选择器；编辑态可直接点已选标签取消，也可点候选行切换，两个位置使用同一份选中状态。建议逐次生效，关闭面板回到默认展示；手机将已选区放在底部面板内，方便连续点选。

候选列表放在整组标签正下方，左边缘对齐标签区起点。点不同标签或行尾加号都使用同一位置，多行时从最后一行下方展开。
