# 会议模块 PRD

## 登录回跳（2026-11-10）

会议房间的“前往登录”通过 URL 的 source 查询参数保留当前会议地址。免输密码邀请的 `invite` 片段在当前标签页内暂存，其他路径、查询参数及片段随回跳保留。认证入口统一校验目标，登录后返回原会议；切换注册、重置或刷新登录页仍保留目标。

会议入口从 lib/auth/auth-actions 直接导入 `signInWithGitHub`、`signInWithGoogle`，用户状态直接读取原生 `authClient.useSession()`；身份变化后整页重建，重新确认会议访问权限。认证动作保持上述命名，弹窗回调对应 `onGitHubSignIn`、`onGoogleSignIn`；不另设 login 动作别名。打开登录页或弹窗的命名保持不变。

已知遗留：use-meeting-access.ts 中登录后关闭弹窗的 Effect 存在 react-hooks/set-state-in-effect 报错，已对 HEAD 原文件复现；本轮回跳整理不修改该状态逻辑。类型检查（ES2022）和构建通过，实际浏览器回跳尚未验收。

## 客户端目录归属（2026-12-16）

会议管理入口组合创建弹窗与议程，议程私有 Hook 放在 `MeetingAgenda/`。创建和邀请分别由 `CreateMeetingModal/` 与 `MeetingInvitationButton/` 封装。会中连接状态类型由 `model/connectionStatus.ts` 维护，会话 Hook 依赖该模型。

会议管理与日历的私有组件、Hook 和模型归入 `views/MeetingManager/`；只服务房间的 P2P 连接 Hook 与辅助文件归入 `views/MeetingRoom/components/MeetingSession/`（`hooks/` 与 `rtc/`）。多入口使用的创建会议及邀请组件归入 `components/meeting/`，邀请模型仍位于组件内部。详见[目录整理方案](../infrastructure/client-directory-plan.md)，权限、会议确认及媒体资源生命周期不变。

创建、入会验证、邀请和评论共用 `shared/contracts/meeting.ts`。创建时浏览器提交毫秒时间戳，路由校验后交给控制器的是 `Date`。验证和邀请分别用一个对象描述入参，取消信号留在请求配置中。会议管理和房间使用同一份评论类型。服务端保留日期对象，客户端通过 HTTP 和实时消息读取时间字符串。会议管理复用 `collectPages` 读取全部分页并按会议 ID 去重，首页只读取本人主持的会议。

## 2026-09-28 列表分页

本轮列表参数、返回结构与调用方迁移以[分页方案](../infrastructure/list-pagination-plan.md)为准，覆盖下文冲突的历史数组返回约定；权限与 UI 样式不变。

## 模块概述

在线会议系统，支持会议 CRUD、P2P 视频通话（WebRTC）、实时聊天评论、会议密码保护。

**服务端**: `server/app/routes/meeting/` + `server/app/controller/meeting/` + `server/app/models/meeting*.ts` + `server/app/socket/meeting/`
**客户端**: `client/src/views/MeetingManager/`（会议列表） + `client/src/views/MeetingRoom/`（视频会议室）

---

## 数据模型

### Meeting
```
{
  title:     string        // 会议标题
  hostId:    string        // 主持人 ID
  startTime: Date          // 开始时间
  duration:  number        // 时长（分钟）
  passwordHash: string     // scrypt 入会密码哈希
  password?: string        // 仅兼容旧数据，首次成功验证后清空
  endedAt:   Date | null   // 结束时间（过期自动结束）
  createdAt: Date
  updatedAt: Date
}
```

### MeetingComment
```
{
  meetingId: ObjectId      // 关联会议
  roomId:    string        // 房间 ID
  content:   string        // 评论内容
  userId:    string        // 发送者 ID
  name:      string        // 发送者名称
  avatar:    string        // 发送者头像
  createdAt: Date
  updatedAt: Date
}
```

---

## API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/meeting/create` | 创建会议。body: `{ title, startTime, duration, password? }` |
| GET | `/meeting/findMyMeeting` | 我的会议列表 |
| GET | `/meeting/list` | 鉴权后的规范化分页查询。query: `{ limit?, offset? }` |
| POST | `/meeting/findByPage` | 鉴权后的旧版分页查询，暂作为兼容入口；仅允许标量白名单筛选 |
| GET | `/meeting/findAllMeeting` | 所有会议 |
| GET | `/meeting/findById` | 按 ID 查询。query: `id` |
| DELETE | `/meeting/delete` | 主持人删除自己的会议。query: `_id` |
| POST | `/meeting/invitation` | 生成可分享的会议邀请。主持人、持有本人本场入会凭证的参会者或能验证会议密码的人可以生成免输密码链接。body: `{ id, accessToken?, password? }` |
| POST | `/meeting/validateAccess` | 登录用户通过密码或邀请校验后取得本人的入会凭证。body: `{ id, password?, inviteCode? }` |
| POST | `/meeting/leave` | 关闭网页或入会确认超时时通过 `fetch(..., { keepalive: true })` 兜底离会。请求体为 `{ roomId, peerId, clientSessionId, attemptId }`，四项和登录账号均匹配时才清理本次入会 |
| GET | `/meeting/comments` | 主持人获取自己会议的历史评论。query: `id` |

内部列表接口统一采用 `limit/offset`：`limit` 默认 20、范围 1–50，`offset` 默认 0；响应 `data` 为 `{ items, total, count, limit, offset, hasMore, nextOffset }`。会议读取 DTO 不返回 `password` 或 `passwordHash`，只返回 `hasPassword`；旧 `/meeting/findByPage` 暂保留原分页包裹结构作为兼容入口。

会议创建后即可邀请。登录用户通过现有密码与有效期校验后取得入会凭证，主持人可结束或删除自己的会议、查看历史评论。列表和详情使用 `endedAt` 表示结束；创建、查询、HTTP 入会及 Socket 加入共用这一生命周期。到达预定结束时间（`startTime + duration`）时，若会议室内仍有在线成员则不打断、不自动结束；当已超时且房间全员离会并持续无人 5 分钟后，系统自动落库结束会议（从未有人进入且已过预定时间的会议在查询时照常自动结束）。详见 [会议事件与生命周期产品设计方案](./meeting-events-design.md)。

旧数据在读取时兼容：已明确拒绝的会议按已结束处理，优先保留原结束时间，其次取旧记录的更新时间。其余历史会议按原排期、密码和结束时间处理。新记录和读接口均省去原审批字段。

---

## 客户端页面

### 会议列表 `/meetings`
- 正式路由采用已确认的会议画板。一个按本地日期分组的议程承载「全部会议 / 我主持的」、日期及状态筛选。默认显示待举行和进行中的会议；全部状态下先看当前与未来日期，再回看历史。组标题显示星期、今天或明天及实际场数，日历标记与页签、状态联动。
- 行内显示起止时刻、标题、时长、主持人与密码提示。桌面点击标题查看详情，未结束的会议行直接提供进入和邀请，已结束的会议向主持人提供评论、向其他用户提供详情。仅主持人可见的删除图标直接打开二次确认。手机保留原有 Sheet 操作。
- 初次加载、失败重试与空态分别呈现。空列表显示「暂无会议」，下方提示桌面用户点击右上角「创建会议」，手机用户点击右上角「+」。限定日期、主持人或已结束状态后无结果时显示「未找到匹配结果」和「可调整筛选条件或切换状态查看」。根据当前条件和设备，用描边按钮（`outline`）提供「清除日期」「筛选状态」「查看全部状态」或「查看全部会议」。
- 桌面页头「创建会议」使用共享 Button 的 36px 蓝底白字主按钮。工具栏与笔记、文件页共用底部分隔线基线；桌面会议行本身不可整行选中或点击，不设整行悬停底色，交互反馈集中在可点击的会议名称与行内操作按钮上。桌面工具栏直接显示待举行、已结束、全部状态三个单选项，选中态与键盘焦点分别标识；日期继续通过紧凑按钮打开日历。行尾按钮常显，桌面空间不足时允许时间和操作换行。
- 侧栏挤窄桌面议程时，起止时间移到标题和会议信息下方，给标题和行尾操作留出空间。
- 桌面会议列表使用灰、白、黑和蓝。左侧日期栏以深色日号、灰色月份、星期和场数标出每一天，窄桌面将日期收成一行组标题。桌面和手机的「今天」标签统一使用 Clarity 主蓝字、浅蓝底与 500 字重，「进行中」保留蓝色文字标签。两端会议详情的日期戳均使用中性灰底和深色月份文字。
- 右侧按会议名称、起止时刻、行内操作依次对齐，组内用细分隔线。页头会议图标使用蓝色。行内「进入会议」常态使用浅蓝填充与同色系细边、主蓝图文，悬停反转为实色主蓝底与反白图文；桌面按钮高 36px，两侧各留 16px。邀请和历史操作使用中性文字，行末删除图标悬停呈现克制危险红提示。详情弹窗中的「进入会议」使用蓝底白字主按钮。
- 首页近期会议（桌面与手机）、会议议程及详情、日历排期统一通过原生链接在新标签页打开 `/meeting/:roomId`（`target="_blank"`、`rel="noopener noreferrer"`）。保留浏览器右键和中键操作，原标签页保持工作区上下文，点击详情弹窗或手机面板中的入会链接时收起浮层。站内入口不另设准备弹窗，密码校验、设备准备及主动加入统一由会议室承接。
- 桌面创建、详情、邀请和评论弹窗复用共享 Dialog，标题与关闭入口固定在上方，正文独立滚动，主要动作收在底栏。详情弹窗展示日期签、会议名称及起止时刻，跨日显示结束日期。邀请弹窗使用统一只读浅底字段呈现会议链接（行内附一键复制链接按钮），以自定义展开按钮切换无原生缩放手柄的只读完整邀请文本，支持手动复制与剪贴板失败自动展开全选；删除确认明确指出受影响的会议及评论，默认焦点在取消。
- 首页和会议路由共用创建表单。标题必填、密码选填。会议日期与开始时间默认并列，手机视口宽度 ≤ 440px 时改为上下两行，各占满一行，间距 14px，给系统时间的 AM/PM 和时钟图标留足空间。时长沿用 30/45/60/120 分钟的滑动分段单选。日期选择后即收起，桌面时间可直接输入或从时分浮层选择。列表已筛日期时预填该日期，其余使用当前本地日期和时刻。
- 在同一页面切换外观或缩放窗口跨过桌面断点时，已打开的创建表单保留输入内容。桌面弹窗和手机 Sheet 共用当前表单实例，主动关闭后重新打开仍按原规则初始化。
- 选择器与提交校验沿用「当前时间 − 5 分钟」宽限，以免填写期间默认值过期。提交组合本地日期与时刻为 `startTime` 毫秒时间戳，成功后刷新列表并允许复制邀请；失败保留表单。首页继续提供近期会议。

### 视频会议室 `/meeting/:roomId`
- `client/src/views/MeetingRoom/index.tsx` — 路由入口，默认导出 `MeetingRoom`，串联访问校验 → 入会准备 → 会中三阶段
- 目录按「复合大组件 `PascalCase目录/index.tsx` 单组件聚合导出 + 私有叶子 `PascalCase.tsx` + 专属 `style.css` 就近内聚」分层，规范见 `.agent/skills/client-component-architecture/SKILL.md`：
  - 顶层仅保留 `types.ts`、纯 TS 本地采集引擎 `media/` 与跨阶段 Hook `hooks/{useLocalMedia,useAudioLevel}.ts`。
  - `components/MeetingAccess/`：门禁，内聚 `useMeetingAccess.ts`、`meetingAccess.ts`。
  - `components/MeetingLobby/`：入会准备页（桌面 / 手机）与 `style.css`。
  - `components/MeetingSession/`：会中，内聚纯 TS 通信引擎 `rtc/`、会中专属 `hooks/`、`model/{connectionStatus,joinError,networkAtoms}.ts`、公共头像、动态麦克风与个体延迟叶子组件（`ParticipantAvatar.tsx`、`SpeakingMicIcon.tsx`、`ParticipantRttBadge.tsx`）、`style.css`，以及 `MeetingTopBar`（含 `ConnectionStatus`、`LayoutModeSelect`）、`MainVideoStage`（含 `AudioAvatarStage`、`ParticipantTile`、`ParticipantMedia`、`ConnectionFloatingCapsule`、`stageMedia.ts` 及就近内聚的 `style.css`）、`MeetingSidePanel`（含 `ParticipantSidebar`、带私有 Hook 与模型的 `CommentPanel`）、`VideoControls` 四个子组件包。不设多组件转导出桶文件。
- 桌面端会中视图按职责拆分为顶栏包（`MeetingSession/MeetingTopBar/index.tsx`、`MeetingTopBar/ConnectionStatus/index.tsx` 与 `MeetingTopBar/LayoutModeSelect.tsx`）、视频舞台包（`MeetingSession/MainVideoStage/index.tsx` 聚合 `ConnectionFloatingCapsule`、`AudioAvatarStage`、`ParticipantTile` 与 `MainVideoStage/style.css`）、右侧统一协作面板包（`MeetingSession/MeetingSidePanel/index.tsx` 内部聚合桌面与移动端的 `ParticipantSidebar` 与 `CommentPanel`）、三段式底部控制栏包（`MeetingSession/VideoControls/index.tsx`）与设备异常弹窗（`MeetingSession/DeviceErrorDialog.tsx`）。

### 桌面端会中界面（Clarity 亮色重构）

- 本节亮色描述为默认外观。入会准备和会中界面跟随[桌面外观偏好](../ui/rebuild-plan.md#221-桌面外观偏好2026-12-16)，调整舞台背景、无画面卡片、协作面板、名牌和控件。视频与共享内容保持原色，舞台衬底和画面上的深色名牌保持辨识度。
- 桌面端会中页面采用 Clarity 白·灰·蓝亮色体系，整体为全视口四区结构：46px 单行顶栏、纯白底布无白框视频舞台、可收拢的右侧统一协作面板，以及全宽三段式底部控制栏。
- **顶栏**。左侧为 14px、600 字重的会议标题与网络状态，右侧保留邀请入口。仅在至少两人参会且有人开启视频或共享屏幕时显示「宫格布局 / 列表布局」选择器，纯语音和单人状态隐藏选择器。桌面按钮高 30px、字号 12.5px，邀请和布局按钮沿用共享描边按钮的悬停反馈。
- **极简连接状态、悬浮掉线胶囊与每人独立 RTT 展示**：顶栏左侧展示动态信号图标与本机汇总实时 RTT（`ms`，有人连通 WebRTC 时取各远端媒体链路 `currentRoundTripTime` 的**下中位数**并彻底停发 `meeting:ping`，仅在单人或尚无有效 WebRTC RTT 时按 10s 回退 Socket `meeting:ping`；标签页处于后台 `hidden` 时暂停采样）；点击展开 `224px` 极简浮卡显示网络状态、汇总 RTT 与单行传输说明（连接异常时底部附带手动重连按钮）。同时，**每位参会者的舞台名牌（视频格左下角磨砂名牌与纯语音大头像底部胶囊）及右侧「成员列表」每行状态区均独立展示该成员的实时 RTT 微标**（远端成员展示本机与该成员的 WebRTC 媒体 RTT，本机成员展示汇总 RTT；`< 150 ms` 采用低对比等宽次级文字，高延迟 `>= 150 ms` 采用正黄色警告色 `--signal-warning-text`，未连通时不显示占位噪音）。基于 Jotai `atomFamily`（`networkAtoms.ts`）由叶子组件 `<ParticipantRttBadge />` 与顶栏 `<ConnectionStatus />` 各自点对点独立订阅，RTT 更新不触发 `MeetingSession` 根组件、`<video>` 画面、聊天面板与底部控制栏重渲染。正常状态采用翠绿信号（`--signal-good`），高延迟波动（`>= 150 ms`）采用正黄色警告色（`--signal-warning` / `--signal-warning-text`），掉线重连中与连接异常统一采用红色（`--signal-danger`）。仅在本机信令重连或连接异常时于视频舞台顶部居中浮现白底细边圆角胶囊（不推挤舞台高度），远端单个成员的媒体恢复由后台静默处理；会中本地设备权限或采集报错改由独立弹窗（`DeviceErrorDialog`）展示，不混入网络连接提示。
- **视频舞台（全员无视频大头像队列 + 满铺画面 + 左键聚焦放大）**：
  1. **全员无视频态（纯语音讨论）**：当全部参会成员均未开启摄像头且无人共享屏幕时，无论当前选择「宫格布局」还是「列表布局」，大舞台统一自动呈现腾讯会议式**无方框大圆形头像水平居中队列**（人多自动折行）；优先显示账户真实头像（过滤空值与 `/default.jpg`，加载失败自动回退），无头像时按 `userId` 稳定分配 Clarity 低饱和柔和色底并显示姓名首字（英文大写首字母）；头像下方胶囊展示麦克风状态与姓名（本机带「我」标签），不触发空框点击放大。常态头像使用轻阴影 `--shadow-xs`，仅自己一人时在阵列下方显示 12.5px 次要提示「等待其他成员加入」。
  2. **单人画面态**：场上仅 1 名参会者且开启摄像头或屏幕共享时，画面容器直接 100% 撑满大舞台内容区（移除原 `820px` 宽度上限和居中留白小框），采用深炭灰底衬 + `object-fit: contain` 完整呈现不裁切。
  3. **宫格布局（`grid`）**：当场上有至少 1 人开启视频或共享且总人数 `≥ 2` 时，自适应列数网格 100% 铺满舞台视口；摄像头人像 `object-fit: cover` 贴边满铺（本机非共享画面水平镜像），关镜头卡片采用柔和浅冷灰底居中展示圆形头像（移除“摄像头已关闭”冗余文字，仅在共享轨道尚未到达时保留轻量“正在连接共享画面…”提示）。单击任意一格即可独占放大，顶栏保留当前布局，画面用深炭灰底衬与 `object-fit: contain` 完整呈现。
  4. **列表布局（`list`）**：左侧主大屏 100% 满铺（深炭灰底衬 + `object-fit: contain` 防裁切）+ 右侧垂直成员队列（手机端为上方主屏 + 下方横向队列）；有人开启屏幕共享且当前未处于独占放大态时自动聚焦共享画面并切入列表布局，共享结束后恢复用户原选布局；**左键单击右侧垂直队列成员**直接将其切换至左侧主大屏，**左键单击左侧主大屏**临时收起右侧队列进入 100% 独占大舞台（再次左键单击或按 `Esc` 恢复右侧队列）。
  5. **放大与还原**。宫格和列表主屏可放大时用放大指针，队列切换主屏时用手型指针，独占态用缩小指针。仅多人独占态在舞台右上角显示「还原视图」半透明磨砂按钮，桌面附 `Esc` 提示，手机热区至少 44px。可用键盘聚焦该按钮。点击按钮、再次点击画面、按 `Esc` 或重选布局均可退出独占。
  6. **说话反馈**：彻底移除视频画框外圈蓝色发光描边；无论成员是否开启视频，正在说话时名牌/胶囊内的**麦克风始终呈现动态绿色声波律动效果**；仅在未开启视频（展示圆形头像）且正在说话时，于**圆形头像外圈泛起柔和 Clarity 蓝发光光环**（动效尊重 `prefers-reduced-motion`）。左下角名牌保持只读磨砂信息徽章（浅底白磨砂、视频/共享半透明暗玻璃）。
- **右侧统一协作面板**：桌面端右侧由单一纯白面板承载顶部紧凑胶囊分段切换（「成员 N / 聊天」+ 未读蓝点）与关闭按钮，与底栏按钮互斥联动。成员列表移除图钉「固定」按钮，展示头像、姓名、本机/共享标签与麦克风（说话时同样呈现动态绿色声波）/镜头状态；当场上有视频或共享画面且人数 `≥ 2` 时，点击成员行可将该成员聚焦到舞台（宫格布局下独占放大，列表布局下切至左侧主大屏，当前聚焦成员行呈现柔和浅蓝高亮；全员无视频或单人态为纯只读行）。聊天面板空态垂直居中提示，底部输入区整合为一体化圆角输入卡片（聚焦整卡亮起 Clarity 蓝描边，输入内容后点亮蓝色发送按钮），完整保留 `@提及`、多行输入、历史浏览新消息回底、草稿保留与未确认重发核对机制。
- **三段式底部控制栏**。桌面五颗主控键高 48px，麦克风和摄像头拆分为主开关与上拉菜单，常显极淡外框和竖分隔线，子按钮悬停与协作按钮同用 `--bg-hover`。闭麦或关镜头时，桌面组合键与手机设备键使用极淡红底和柔和描边，保留深色标签与红色斜杠图标。中间「共享屏幕」进行中呈现 Clarity 浅蓝底与蓝框蓝字，「成员」人数内联在标签旁不遮挡图标，「聊天」仅在有未读消息时于图标右上角展示 Clarity 蓝数字角标；右侧独立放置白底细红框「离开会议」按钮（含挂断图标，悬停转实红白字，打开退出/主持人结束二次确认弹窗）。

### 会议体验改进（本轮）

- 流程：身份/密码验证 → 入会准备 → 主动加入 → 会中协作 → 仅自己离开或确认结束所有人的会议。准备期间不连接会议 Socket、不向他人发送媒体；默认关闭设备，不自动请求摄像头/麦克风权限。
- 入会准备支持分别开启摄像头和麦克风、预览、音量检测、选择设备、失败重试。设备默认关闭，直接点击「加入会议」即以无音视频静音状态入会；设备切换保留开关状态，晚到的权限结果、离会、校验失效及页面卸载均释放媒体。
- 会议室独立于工作区。准备页无顶栏，会中顶栏仅提供会议内操作，两者均不提供返回首页或会议列表的入口。门禁仅在需要密码时展示「会议密码」与输入框。无密码会议仍自动校验，若停留在门禁则展示会议主题和「直接进入会议室」。找不到房间时仅手机显示原有返回按钮，已结束时沿用原有返回规则。
- **准备页布局**。双端沿同一中轴排列，Clarity 画布随明暗主题变化，顶部沿用登录页的蓝绿柔光。不可点击的 20px 品牌图标与「准备加入」居中并排，下方显示会议标题，空标题显示「会议」，长标题可换行。
- **本机预览**。取景框使用 18px 圆角、细边与轻阴影。关闭摄像头时显示柔和的冷灰渐变和本人圆形头像。过滤空地址与 `/default.jpg`，无有效图片或加载失败时按账号稳定配色并显示姓名首字，无姓名时显示关镜头图标。头像下方显示单行「摄像头未开启」，点击中央区域可快捷申请摄像头权限，等待时显示「正在请求摄像头权限…」。开启后使用深色衬底，本机画面水平镜像并铺满取景框，发送给他人的画面保持原样。
- **设备控制**。取景框底部居中悬浮一条磨砂胶囊，麦克风和摄像头开关以细竖线分隔，独立于画面点击区。关镜头时胶囊随主题使用浅色或深色表面，开镜头后使用深色半透明底。双端按钮统一采用动作文案：关闭时显示「开启麦克风」「开启摄像头」（仅斜杠图标用红色），开启后切换为「关闭麦克风」「关闭摄像头」（浅蓝底与蓝色图文，等宽排布不跳动），等待授权显示「请求中…」。开麦后在麦克风按钮内显示三段实时输入电平，头像外圈的柔蓝光晕随音量变化。动效尊重 `prefers-reduced-motion`。
- **设备选择与授权**。预览下方只列出浏览器返回非空设备标识的输入来源，未指定时显示「默认麦克风」或「默认摄像头」。没有可选来源时整行隐藏。键盘聚焦或列表展开时显示单层焦点环，鼠标收起后恢复常态。申请中仅锁定对应设备控件，开关显示「请求中…」，暂停「加入会议」并仅在等待授权期间居中提示「正在等待设备权限」与行内动作「跳过并直接加入」（点击会取消待授权请求、关闭两路设备并直接入会）。各路失败时单独提示，可再次开启或选择设备重试。
- **桌面准备页**。单列最大宽度 560px。26px 标题下方依次为 16:9 取景框、按需显示的 36px 高设备选择器与权限提示。视口高度不超过 720px 时可压缩预览高度。两类设备选择器等宽并排，单类占满一行。下方居中放置唯一主按钮「加入会议」（不设冗余的旁听/仅收听按钮）。底部的隐私提示「预览仅自己可见，加入后才会连接会议」与锁图标一同居中。
- **手机准备页**。22px 标题下方为 4:3 取景框，高度上限 `clamp(196px, 38dvh, 320px)`，头像由桌面的 76px 缩至 64px，开关热区至少 44px 高。取景框下居中显示隐私提示，再按需显示单列 44px 高设备选择器和权限提示。内容可滚动，固定底栏避开安全区，铺满展示 48px 高「加入会议」主按钮。
- 每位远端成员的音频独立播放，所有视频元素静音；画面选择与摄像头开关不决定谁能被听到。浏览器阻止自动播放时提供明确的开启声音入口。
- 屏幕共享与摄像头状态分离，停止共享恢复共享前的摄像头开关；无需摄像头也可以共享，不支持的浏览器显示说明。
- 离会确认复用共享弹窗（桌面）与底部面板（手机），采用 360px 纯白一体轻量确认卡，不加内部分隔线与灰底栏，说明文字使用次级灰，桌面遮罩使用更清透的冷墨半透明层，初始焦点落在「取消」。第一步按垂直等宽三档权重依次排列：Clarity 主蓝白字「仅我离开」、无边框清爽浅红底正红字「结束全员会议」（仅主持人可见）与无框文字「取消」。点击「结束全员会议」后切换为「确认结束所有人的会议？」，顶格呈现无边框清亮实红底白字「确认结束会议」，第二格由「取消」接替原结束按钮位置（桌面与手机均防连点误结束），最底保留轻量化「仅我离开」。手机按钮热区至少 48px，请求期间禁止重复提交、离开和关闭。
- 主持人仅自己离开或关闭页面不会结束会议。仅主持人二次确认结束、会议删除或超过预定时间且持续无人 5 分钟后才结束。不新增主持人转交接口。
- 会中关闭或刷新网页时弹出浏览器原生防误操作确认（`beforeunload`）；用户确认关闭后在 `pagehide` 中释放本地媒体、同步发送 `meeting:leave` 并通过 `POST /meeting/leave`（`keepalive`）兜底，服务端立即移出房间。主动点「离开会议 / 结束会议」或收到 `meeting:ended` / `meeting:kicked` 时跳过关闭拦截。
- 显示信令连接/重新入会状态；入会、聊天发送、结束请求均有超时和断线失败反馈，不在重连后自动补发写操作。超时不代表服务端未执行，聊天重发前应检查记录。
- 创建成功后、会议列表和会议内共用邀请入口。无密码会议使用普通地址；受保护的会议使用 `/meeting/:id#invite=…`。邀请人尚未验证时可输入密码生成免输密码链接，也可复制普通邀请。复制按钮与手动复制使用同一条链接。
- 收件人登录后自动兑换邀请，取得本人本场的入会凭证，进入设备准备页并主动加入。邀请只对本场有效，会议结束或删除后失效。旧链接和无效邀请保留手动输密码入口。登录跳转只携带会议路径，邀请在当前标签页衔接。分享内容不含原始密码和个人入会凭证。
- 本轮不部署 TURN、不改变数据库和现有鉴权协议；跨网络可用性仍需后续配置 TURN 并真实验证。会议笔记、录制、字幕和 AI 纪要不在本轮范围。
- 流程图：`docs/meeting/meeting-experience.excalidraw`。

### 聊天、状态与布局优化

- 自己发送的消息使用浅蓝底、正文主色和细蓝边，双方消息中的 `@提及` 均用 `--primary-hover` 突出。
- 聊天草稿和发送状态由当前会议页面统一持有，关闭右侧聊天面板不丢草稿；离会或切换房间清空，不写入浏览器持久存储。发送期间允许继续编辑，成功确认只清除未被修改的原草稿。
- 发送明确失败与结果未确认分别展示，超时或在途断线不自动重发；同一份未确认内容需要用户核对记录后显式确认重发。发送流程持有在途锁，避免同一事件循环重复发送。
- 打开聊天默认展示最新消息；查看历史时新消息不抢滚动位置，通过“新消息”入口回到末尾。历史快照补入旧消息不计为新到达消息。
- 顶栏仅展示本机连接状态与实时延迟（正常绿、延迟波动正黄、掉线重连与异常红），不堆砌逐人协商耗时与重试次数；远端单成员恢复在后台静默进行，仅本机信令重连或异常时于舞台顶部悬浮白底胶囊提示并保留手动重连入口，设备权限报错由独立弹窗承接。
- 全员未开启摄像头且无屏幕共享时，舞台呈现无方框大圆形头像水平居中队列。场上有视频或共享画面且人数 `≥ 2` 时，顶栏提供「宫格布局 / 列表布局」选择，支持鼠标左键单击画面直接聚焦或 100% 独占放大（点击「还原视图」、再次左键单击、按 `Esc` 键或重新选择顶栏布局即可退回）；未处于独占放大态时，新的屏幕共享自动聚焦并切入列表布局，共享结束后恢复用户原选布局，期间用户可主动选回宫格布局或点击右侧队列成员切换左侧主大屏。
- 成员媒体协议增加可选 `isScreenSharing` 布尔值，仅用于呈现，不授予新权限；缺失按 false 处理，旧数据可读，新客户端应与支持此字段的后端一起发布。共享仍复用单条视频轨道，不增加第二路视频或系统音频。

---

## 实时通信（Socket.IO + WebRTC）

历史通信架构图保留了[本地白板](./communication-architecture.whiteboard.html)、[高清 PNG](./communication-architecture.png)、[SVG](./communication-architecture.svg)、[可编辑源图](./communication-architecture.excalidraw)和[原始输入](./communication-architecture.scene.json)。当前入会、离会与重连流程以[会议事件方案](./meeting-events-design.md)为准。

### 连接可靠性、专属通道与局部渲染优化（2026-12-11 更新）

完整产品规则、RTT 算法与 Jotai 局部渲染架构见 [会议事件、心跳采样与局部渲染产品设计方案](./meeting-events-design.md)。

- **会议室专属 Socket 通道**：全站仅会议室会中阶段建立 Socket 连接，服务端抽离为独立会议 Socket 模块并使用专属命名空间 `/meeting`（握手路径保持 `/socket.io`），移除未使用的历史全局 `user-handler` 及客户端 `socketAtom` / `socket-status`。
- 信令在线、已授权入会、每位成员的媒体连通分别建模；底层连接追踪与直连/中继统计供内部调度与实时延迟测量使用，不记录 SDP、候选地址和凭证。
- **双层心跳与按需 RTT 采样**：传输层保活心跳设为 `pingInterval: 10s / pingTimeout: 8s`（异常掉线 10–18s 判死）。媒体连通后由 `PeerNetwork` 单一 5s 定时器批量并发读取各 Peer 的 WebRTC RTT（首连立即采样，`±2ms` 死区防抖，多人汇总采用**下中位数**避免远端单点弱网误报或局域网单点掩盖），期间停发 `meeting:ping`；仅在无有效 WebRTC RTT 时按 10s 回退 `meeting:ping`，标签页切至后台（`document.hidden`）自动暂停采样。
- **Jotai 叶子级渲染隔离**：通过 `useStore()` 将纯 TS `PeerNetwork` 采样结果写入 `peerRttAtomFamily(peerId)` 与 `summaryNetworkAtom`，仅由顶栏 `<ConnectionStatus />` 与各成员名牌/列表行的 `<ParticipantRttBadge />` 独立订阅，消除整树重渲染；成员离会或重置时清理对应 family 原子。
- 入会登记完成即返回确认，历史评论通过 `meeting:comments`（`mode: "snapshot"`）独立同步并按消息 ID 合并。关键请求使用在线发送、原生 ack 超时及断线失败，不自动重放写操作。
- 开启 Trickle ICE。STUN/TURN 从服务端环境配置读取；TURN 使用共享密钥签发短期凭证，仅提供给已授权成员；未配置时明确提示跨网络能力受限。
- 服务端协调每对成员的连接代次及唯一发起方；自动恢复按连接代次比较后替换，过滤旧信令，设置建连超时、有限退避和手动重试。
- **关页即退、重连即重进**：关闭 Socket.IO `connectionStateRecovery` 并移除服务端 15 秒延迟恢复队列。主动离会、确认关页（`meeting:leave` + `POST /meeting/leave` keepalive）及任意 Socket `disconnect` 均立即移出房间并广播 `meeting:members`。本机异常断网期间保留会中界面与本地媒体轨道，网络恢复后自动携带原凭证重新执行 `meeting:join` 入会并补齐断线期间聊天。
- **席位策略**：通过服务端环境变量 `MEETING_SINGLE_SEAT`（默认 `false`）控制。测试阶段允许多席位共存，但同一标签页（相同 `clientSessionId`）重连仍自动覆盖旧连接；开启 `MEETING_SINGLE_SEAT=true` 后切换为单账号单席位顶替，服务端向同房间旧连接发送 `meeting:kicked` 并立即移出，旧端释放设备并停止自动重连。
- **超时不停会与空房收尾**：到达预定结束时间时只要房间内仍有在线成员则会议自然继续；入会凭证 `accessToken` 有效期取 `max(预定结束时间, 签发后 6 小时)` 以保障拖堂期间重连与新入会，且每次入会仍实时查库校验 `endedAt`。当已超时且房间全员离会后，启动 5 分钟空房宽限定时器，期间无人重进则自动结束会议。
- 部署保持单实例内存房间状态；本轮不引入分布式适配器或 SFU。真实跨网络及 TURN 中继验收需要部署可用服务。
- 恢复流程图：`docs/meeting/connection-recovery.excalidraw`。
- **多端测试与重连隔离（2026-12-15）**。同一账号可在不同设备或标签页同时参会。每个会中页面独立生成 `clientSessionId`，自动恢复和手动重试均保留该值。每次入会的 `attemptId` 从 1 开始递增。服务端按房间、认证账号和页面区分席位，仅允许仍在线且有效的最新请求在校验成功后替换本页旧连接。离会、断线和超时使对应的在途请求失效。单席位切换仍留到后续。
- **入会确认与媒体顺序**。入会等待 10 秒，逾期未登记的请求不得再占位。若确认丢失，客户端取消本次入会并清理对应成员和媒体连接，保留手动重试。仅成功确认后使用成员快照和发送媒体状态。第一次入会快照的媒体版本为 0，后续完整状态按本次入会内严格递增的 `mediaRevision` 更新。协商通知与信令按接收方页面和入会代次过滤。已收到有效协商且新连接正在建立或已连通时，旧协商请求确认超时不触发额外重建。

#### ICE 部署配置

自托管服务由 `turn/` 目录提供，不自行实现 TURN 协议。`pnpm turn:init --mode local --address <本机局域网IPv4>` 生成不会覆盖已有文件的专用配置及随机密钥；`pnpm turn:up` 单独启动。生产用 `--mode production` 和真实公网 IPv4 初始化，同一次后端部署自动带起已配置的 coturn。具体网络、TLS 和验收要求见 `turn/README.md`。

在服务端现有环境文件中配置（不在客户端存长期密钥）：

| 变量 | 内容 |
|------|------|
| `MEETING_STUN_URLS` | 可选，逗号分隔的实际 `stun:` / `stuns:` 地址 |
| `MEETING_TURN_URLS` | 可选，逗号分隔的实际 `turn:` / `turns:` 地址；按部署开放 UDP、TCP/TLS |
| `MEETING_TURN_SECRET` | 与 TURN 服务 REST 临时凭证机制一致的共享密钥，必须和 TURN 地址成对配置 |

没有默认公共 STUN/TURN。未配置时传递空 ICE 列表，并在界面提示跨网络能力受限。
TURN 用户名为 `到期秒数:用户ID`，密码为共享密钥计算的 HMAC-SHA1 Base64；凭证有效一小时，入会及后续媒体重建重新签发。长期密钥不进入 ack、信令、日志或邀请。
两位成员都必须中继时，允许同一台 coturn 的两个分配互通。生产部署只为中继容器自身保留单地址例外，不允许通过环境变量指定私网目标。其他容器、宿主机内网地址、环回、链路本地地址和其余私网仍禁止作为中继目标。浏览器只收到原有公开服务地址和短期凭证。

验收分别覆盖直连、单端中继和双端强制中继。检查实际选中的候选对、双向音频接收和视频解码增量，并验证其他内网目标仍被拒绝。端口开放、STUN 响应或出现中继候选均不足以判定通话成功。

客户端连接读取顺序：`useMeetingSession` → `useP2PConnection` → `socketEvents` / `useSocketActions` → `PeerNetwork`（`rtc/`）→ `PeerSession`。
服务端读取顺序：`membership-events` → `peer-negotiation` → `peer-negotiation-state` → `room-state`（统一成员表与超时空房收尾）。

### 会议实时事件契约（统一 `meeting:*` 前缀）
| 事件 | 方向 | 说明 |
|------|------|------|
| `meeting:join` | Client → Server (ack) | 携带 `clientSessionId`、`attemptId` 和初始媒体状态，成功返回本次代次、成员快照与临时 ICE 配置 |
| `meeting:leave` | Client → Server | 按当前连接及 `{ roomId, clientSessionId, attemptId }` 取消待加入请求或清理本次席位，重复和过期离会无副作用 |
| `meeting:media-sync` | Client → Server | 携带 `{ roomId, clientSessionId, attemptId, mediaRevision, media }`，仅接受当前席位更新版本的完整开关状态 |
| `meeting:members` | Server → Client | 广播房间全量在线成员快照（唯一成员真相源，统一驱动 UI 与 Peer 协调） |
| `meeting:rtc-negotiate` | Client → Server (ack) | 校验同房间后分配连接代次，`expectedConnectionId` 用于比较后替换；返回新临时 ICE 配置 |
| `meeting:rtc-session` | Server → Client | 发布双方成员、唯一发起方、连接 ID、递增版本及本成员临时 ICE 配置 |
| `meeting:rtc-signal` | Client ↔ Server | WebRTC 信令数据转发（携带 `connectionId` 校验） |
| `meeting:comment-send` | Client → Server (ack) | 发送聊天消息 |
| `meeting:comments` | Server → Client | 下发历史评论快照或实时新增消息（`{ mode: "snapshot" \| "append", comments }`） |
| `meeting:end` | Client → Server (ack) | 主持人结束所有人会议 |
| `meeting:ended` | Server → Client | 通知房间成员会议已结束（`reason`: `host_ended` / `deleted` / `expired`） |
| `meeting:kicked` | Server → Client | 单席位顶替模式下通知旧连接已被新端替换，停止自动重连 |
| `meeting:ping` | Client → Server (ack) | 已认证连接往返延迟测量（只读心跳 ack） |

### 实时权限约定

- 当前产品不支持游客入会；Socket 握手必须携带有效 Session/JWT。
- `/meeting/validateAccess` 成功后返回绑定 `meetingId + userId` 的签名凭证（有效期不低于 6 小时，保障拖堂重连与新入会；每次 `meeting:join` 仍实时查库校验会议是否已结束）。
- `meeting:join` 必须携带该凭证；服务端再次校验会议状态。
- 信令只能发给同一房间成员，评论和结束会议都要求调用者已加入对应房间。
- 评论身份完全取自服务端认证用户，不接受客户端自报的用户 ID、姓名或邮箱。
- 房间成员和评论响应不广播邮箱，只返回显示所需的用户 ID、名称和头像。
- 评论写入持有会议级栅栏；删除会议或注销主持人账号会先关闭该会议并等待在途评论完成，避免删除后写回孤儿评论。
- 只有主持人可以结束会议，数据库更新同时带 `hostId` 条件。
- 入会密码使用 scrypt 哈希；旧明文记录在首次成功校验后自动升级。
- 密码失败按 `meetingId + userId` 和会议总量限流，避免持续暴力尝试。
- 会议到达预定时间时若室内仍有成员则继续进行；仅当已超时且房间持续无人 5 分钟，或主持人结束/删除会议时，会议才正式结束并广播 `meeting:ended`。
- Socket 断线重连后客户端自动使用原入会凭证重新执行 `meeting:join`；凭证失效或会议已结束时退回访问校验或会议列表。
- `meeting:rtc-signal` 必须携带当前 `connectionId`，服务端拒绝旧代次和非法信令类型；新旧版本客户端需与服务端一起发布。
- Socket ack 在调用前做运行时函数校验，成员从 `meeting:members` 快照移除时立即销毁对应 WebRTC Peer。

### 客户端 Hooks
| Hook | 路径 | 用途 |
|------|------|------|
| `useLocalMedia` | `views/MeetingRoom/hooks/useLocalMedia.ts` | 准备页和会议室共享本地媒体，按需申请和统一释放 |
| `useMeetingPing` | `views/MeetingRoom/components/MeetingSession/hooks/useMeetingPing.ts` | 仅在无已连通 WebRTC RTT 时按 10s 低频运行 `meeting:ping` 回退测速（后台自动暂停），写入 `summaryNetworkAtom` |
| `useP2PConnection` | `views/MeetingRoom/components/MeetingSession/hooks/useP2PConnection.ts` | 管理 WebRTC peer 连接与断线重入 |

---

## 可复用组件

| 组件 | 路径 | 用途 |
|------|------|------|
| MeetingAgenda | `views/MeetingManager/components/MeetingAgenda/` | 会议管理列表，Hook 与模型在会议页内部 |
| RecentMeetings | `views/HomePage/components/RecentMeetings/` | 首页近期会议列表，会议管理使用独立的议程 |
| CreateMeetingModal | `components/meeting/CreateMeetingModal/index.tsx` | 会议页与首页共用的创建会议弹窗 |
| MeetingSchedule | `views/MeetingManager/components/MeetingCalendar/MeetingSchedule.tsx` | 会议日历内部的时间表 |

---

## 如何开发新功能

### 添加会议交互能力
1. 在 `server/app/socket/` 添加新的事件处理
2. 在客户端对应 hook 中添加事件监听
3. 更新 UI 组件响应新事件

### 扩展评论功能
1. 修改 `server/app/models/meetingComment.ts`（如需新字段）
2. 在 `server/app/routes/meeting/` 添加 Schema 和类型化路由声明，并在 `server/app/controller/meeting/` 实现用例
3. 更新 `client/src/views/MeetingRoom/components/MeetingSession/MeetingSidePanel/CommentPanel/index.tsx`

---

## 依赖关系

- 依赖 **auth** 模块（认证）
- 依赖 **socket**（P2P 信令）
- 客户端依赖 `simple-peer`（WebRTC 实现）

## 移动端行为

手机端（`< 768px`）跟随澄明、柔白、暖纸预设及明暗模式，避开屏幕安全区。操作热区至少 44px，Sheet 操作行至少 48px。横屏与矮视口允许内容滚动，不依赖悬停。

- **会议议程**。二级页头使用共享的蓝色创建按钮。范围页签与状态、日期筛选按宽度换行，选定后可在工具栏直接清除日期。分组日期吸附在含顶部安全区的页头下方。单列议程显示两行以内的标题、进行中标识与时间，保留直接入会、主持人查看历史评论和更多操作。详情 Sheet 展示完整标题、排期及有权限的动作，删除仍需独立确认。评论记录保留固定标题与可滚动正文。
- **校验与准备**。需要密码时输入框和验证按钮在键盘上方可达。会议已结束或找不到房间时可返回首页。准备页展示本机预览、开启后的麦克风电平、设备开关和已授权的设备来源。预览只在用户主动开启摄像头后显示。设备申请期间保留「仅收听加入」，设备失败可重试。主次操作避开底部安全区，准备阶段不建立会中连接。
- **会中舞台与控制**。顶栏为标题、网络状况、按需显示的布局切换与邀请留出独立空间，长标题省略。底栏直接提供麦克风、摄像头、更多、成员、聊天与离开。「更多」Sheet 承载共享屏幕和设备选择，共享中在底栏标出状态并可从面板停止共享。仅主持人可结束所有人的会议，第二次确认按钮与首次操作错开位置，避免连续点按误结束。连接浮层限制在舞台内，发送反馈与控制栏分区显示。
- **成员与聊天**。两者复用共享 Sheet，成员可聚焦时点选后收起面板，纯语音和单人状态仍只读。聊天记录独立滚动，键盘弹起时输入区与发送按钮保持可达，输入字号至少 16px。保留草稿、提及、未读回底和未确认消息核对重发。
