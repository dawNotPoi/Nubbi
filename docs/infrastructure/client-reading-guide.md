# 从两个操作读懂 Nubbi 客户端

先打开 [Route.tsx](../../client/src/Route.tsx) 找到页面入口。再看 [MeetingRoom](../../client/src/views/MeetingRoom/index.tsx) 如何把入会校验、入会准备和会中界面串起来。用户点击进入前，`joined` 只服务当前房间，所以它留在组件里。

## 先看一个组件包

[首页近期会议](../../client/src/views/HomePage/components/RecentMeetings/index.tsx) 是很小的例子。

```text
HomePage/
├─ index.tsx                       首页管理创建弹窗
└─ components/
   └─ RecentMeetings/
      ├─ index.tsx                 读取缓存，筛选并组合列表
      └─ MeetingRow.tsx            展示一场会议，提供邀请和入会操作
```

父级只导入 `./components/RecentMeetings`。单行由列表独占，就近平铺。[邀请按钮](../../client/src/components/meeting/MeetingInvitationButton/index.tsx) 同时服务首页与会议管理，放在共享的会议组件目录。判断一个文件放哪，先找出哪些地方需要直接调用它。

## 路线一　为什么展开 A 时 B 不需要跟着更新

1. 打开 [NoteTree.tsx](../../client/src/components/layout/WorkspaceSidebar/components/NoteMenu/NoteTree.tsx)，搜索 `expandedAtom`。节点按笔记 ID 用 `useMemo` 保持同一个订阅，读取的值只有 `true` 或 `false`。
2. 打开 [noteAtom.ts](../../client/src/store/atom/note/noteAtom.ts)，看 `createNoteExpandedAtom`。共享集合保存所有展开的 ID，每个节点只取 `has(noteId)`。集合变化时派生值可能重新计算。B 的布尔值没变，这次订阅就不会要求 B 更新。父组件和其他属性仍可能让它重新渲染。
3. 找到 `updateNoteExpansionAtom`。点箭头使用 `toggle`，拖动悬停使用 `expand`。已经展开时再次悬停会提前返回。[拖放组件](../../client/src/components/layout/WorkspaceSidebar/components/NoteDndProvider/index.tsx) 只写状态，用 `useSetAtom` 即可。
4. 需要子节点时，[useNoteTreeQuery](../../client/src/components/layout/WorkspaceSidebar/components/NoteMenu/useNoteTreeQuery.ts) 按账号和父级读取目录。展开状态由 Jotai 管理，目录记录由 TanStack Query 缓存。

顺着 [AppProvider.tsx](../../client/src/AppProvider.tsx) 的 `HydrateQueryClient` 可以看到，`atomWithQuery` 和 `useQuery` 共享查询客户端。两种读取方式可以使用同一份缓存。

## 路线二　从编辑器追到 server

| 顺序 | 打开文件 | 重点看什么 |
| --- | --- | --- |
| 1 | [NoteEditor](../../client/src/views/NoteEditor/index.tsx) → [useNoteDocument](../../client/src/views/NoteEditor/hooks/useNoteDocument.ts) | 为什么正文和面包屑分开查询，查询键为什么包含账号 |
| 2 | [useNoteDraft](../../client/src/hooks/useNoteDraft.ts) → [editorDraft.ts](../../client/src/lib/note/editorDraft.ts) | 同一篇草稿如何复用写入队列，`saveContent` 在哪儿带上修订号 |
| 3 | [noteMutationAtom.ts](../../client/src/store/atom/note/noteMutationAtom.ts) → [api/note.ts](../../client/src/api/note.ts) | `mutationFn: updateNoteContent` 直接传递同一个参数对象，缓存逻辑与网络请求各自负责什么 |
| 4 | [共享类型](../../shared/contracts/note.ts) → [路由校验](../../server/app/routes/note/schemas.ts) → [路由](../../server/app/routes/note/index.ts) | TypeScript 在编译时描述字段，Zod 在请求到达时校验实际输入 |
| 5 | [server 更新逻辑](../../server/app/controller/note/update.ts) → [请求层](../../client/src/api/request.ts) | 为什么请求成功还需要检查 `accepted`，什么时候可以安全读取 `note` |

假设两台设备都打开第 3 版。第一台保存后，服务端已经是第 4 版。第二台带着 `baseContentRevision: 3` 提交另一段内容。请求可以成功送达，服务端仍会返回 `accepted: false`。草稿会核对远端内容和上次写入，确实冲突时保留本地修改，避免继续覆盖。

## 改接口时，类型写在哪里

以 [文件目录](../../client/src/api/file.ts) 为例，函数签名只写一次返回类型。

```ts
/**
 * @param params 当前目录与筛选条件。
 * @returns 一页文件、文件夹和面包屑。
 */
export const listFiles = (params: FileListParams = {}): Promise<FileListData> =>
  getJson("/file/list", params);
```

- [shared/contracts/file.ts](../../shared/contracts/file.ts) 描述双方约定的字段。服务端组装时用 `FileListData<Date>`，浏览器收到的日期为字符串或空值。用 `kind` 区分文件和文件夹后，再访问各自的字段。
- [request.ts](../../client/src/api/request.ts) 检查 HTTP 状态和通用响应结构。接口报错抛出 `ApiRequestError`。类型参数不会在运行时逐字段校验业务数据。
- [useFileDirectory](../../client/src/views/FileManager/hooks/useFileDirectory.ts) 读取 `query.data` 就能拿到结果。[useFileSelection](../../client/src/views/FileManager/hooks/useFileSelection.ts) 持有当前视图的选择。数据库模型留在服务端，选中状态留在页面。

面试前可以合上代码，试着回答一个问题。假如把树节点的订阅从单个布尔值改成整个展开集合，拖动鼠标经过一排目录时，哪些组件会接到更新，哪些请求才需要发出？能分别解释渲染与请求，就读懂了这两层状态的分工。
