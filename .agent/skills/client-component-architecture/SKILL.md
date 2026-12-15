---
name: client-component-architecture
description: >-
  Nubbi 客户端 React 组件分层封装、目录归属与命名规范（views 路由大组件包、PascalCase 同名组件目录 + index.tsx 单组件聚合导出、私有子组件/Hook/模型/style.css 就近下沉内聚、纯 TS 领域引擎与 React Hook 分离、禁止多组件转导出桶文件与跨兄弟包穿透引用）。在 client/src 下新建、拆分、移动、重命名或重构任何页面（views/）、复合组件（components/）、自定义 Hook、领域状态机或组件样式时必须读取并遵守。
---

# 客户端组件架构规范

样板实现：`client/src/views/MeetingRoom/`。新增或重构页面、复合组件前先对照本文件，完成后用文末自检清单复查。

## 五条核心规范

1. **复合组件包（含 `views/<ViewName>/` 路由大组件）**
   - 含私有子组件、`style.css`、私有 Hook / 模型或子组件包的复合组件，目录名用 `PascalCase` 组件名。
   - `index.tsx` 引入内部零件，聚合成**唯一一个同名主组件**并默认导出：`export default function <FolderName>`。
   - `Route.tsx` 只 `import("./views/<ViewName>")`，不穿透引用内部文件。
   - **禁止**把 `index.tsx` 写成 `export { A, B }` 之类的多组件转导出桶文件。

2. **层层树状封装**
   - 简单私有叶子用 `PascalCase.tsx` 放在所属包目录内，在模块顶层声明，不在父组件函数体内定义。
   - 带多个零件的子区域继续封装为嵌套 `PascalCase/index.tsx` 子组件包。
   - 兄弟包共用的小叶子上提到最近的公共父包；**严禁跨兄弟包导入对方私有文件**。

3. **按真实作用域就近下沉**
   - 只被单个包使用的 Hook（`useXxx.ts`）、纯函数模型（`camelCase.ts`）、样式（统一命名 `style.css`）放进该包目录。
   - 只在某个业务阶段才挂载的逻辑，收进该阶段的大组件包。
   - 页面顶层只留跨阶段共享的能力；跨页面复用才上提到 `client/src/{components,hooks,lib}/`，共享层**不得**反向导入 `views/`。

4. **纯 TS 领域引擎与 React Hook 分离**
   - 不依赖 React 的硬件采集、网络协议、连接池、状态机放在独立 `camelCase` 目录（如 `media/`、`rtc/`）。
   - `hooks/` 只放 `use*.ts`，禁止把非 Hook 的纯 TS 模块塞进去。

5. **渐进迁移**
   - 新增或重构的页面 / 复合组件必须遵守本规范。
   - 存量小写目录（已确认约定的 `views/login`、尚未重构的 `views/note` 等）在对应模块重构并同步该模块 PRD 时再迁移；不在无关任务中批量改名，也不改既有 CSS 类名。

## 命名速查

| 对象 | 规则 | 示例 |
| --- | --- | --- |
| 页面 / 复合组件目录 | PascalCase | `views/MeetingRoom/`、`MeetingSession/` |
| 包入口 | `index.tsx`，默认导出同名主组件 | `MeetingSession/index.tsx` |
| 私有叶子组件 | `PascalCase.tsx` | `ParticipantAvatar.tsx` |
| Hook | `useXxx.ts` | `useMeetingPing.ts` |
| 模型 / 引擎 / 工具 | `camelCase.ts` | `connectionStatus.ts`、`peerNetwork.ts` |
| 领域引擎目录 | `camelCase/` | `media/`、`rtc/` |
| 组件专属样式 | `style.css`（组件包内） | `MeetingLobby/style.css` |

## 样板目录（`client/src/views/MeetingRoom/`）

```text
MeetingRoom/
├── index.tsx                  # 路由入口：串联 Access → Lobby → Session
├── types.ts                   # 跨阶段共享类型
├── media/                     # 纯 TS：本地设备采集引擎（准备页与会中共用）
├── hooks/                     # 仅跨阶段共享的 Hook（useLocalMedia、useAudioLevel）
└── components/
    ├── MeetingAccess/         # 阶段 1：门禁，含私有 useMeetingAccess.ts、meetingAccess.ts
    ├── MeetingLobby/          # 阶段 2：入会准备，含 style.css
    └── MeetingSession/        # 阶段 3：会中
        ├── index.tsx
        ├── style.css
        ├── rtc/               # 纯 TS：WebRTC 与信令引擎
        ├── hooks/             # 会中专属 Hook
        ├── model/             # 会中纯函数模型
        ├── MeetingTopBar/  MainVideoStage/  VideoControls/
        └── MeetingSidePanel/  # 内含 ParticipantSidebar/、CommentPanel/（私有 Hook 与模型）
```

## 自检清单

- [ ] 复合组件目录为 PascalCase，`index.tsx` 只默认导出一个同名主组件，没有多导出桶。
- [ ] 没有跨兄弟包导入私有文件，没有 `../../../../hooks/...` 这类跨多层引用私有逻辑。
- [ ] 单包私有的 Hook / 模型 / 样式已下沉到该包目录。
- [ ] 非 Hook 的纯 TS 模块不在 `hooks/` 下。
- [ ] 共享层没有导入 `views/`；`Route.tsx` 只引用页面包入口。
- [ ] 需求口径变化先改 `docs/<module>/PRD.md`，同一提交保持一致。
