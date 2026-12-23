# UI 与样式规范

> 生效路径：`client/src/**`。覆盖 **Desktop 与 Mobile（`< 768px`）**，平板端延后。
> 单页业务视觉细节（Home / Auth / 会议列表等）以对应 `docs/<module>/PRD.md` 与 `docs/ui/rebuild-plan.md` 为唯一来源，本文件仅定义跨页面 UI 系统规范。

## 一、视觉方向与色彩 Token

- **视觉体系**沿用 **Clarity 白·灰·蓝叠层体系 + Soft Semantic Accents** 与固定的「澄光极光章」品牌标识（完整色阶与状态见 `.agent/skills/clarity-ui-color-system/SKILL.md`）。界面层级、动效与边界参考按 `docs/infrastructure/agent-tools.md#任务分流` 按需查阅。
- **Token 唯一来源**：`client/src/theme.css`（由 `tailwind.config.js` 映射工具类，`styles/primitives.css` 管 Base UI 状态与浮层动效）。业务代码禁止写死另一套 hex/rgb 或用 Tailwind 默认色板模拟主题色。
- **核心叠层原则**：
  - 纯白主画布 `#FFFFFF` + 清冷微灰侧栏 `#F8F9FB` + 呼吸感细边框 + 轻盈选中/内嵌灰槽 `#EAECEF`。
  - 文字与图标四级同阶（`#111827` / `#525866` / `#878E9B` / `#B4BCC8`），图标继承 `currentColor` 随文字同步升阶。
  - 主操作、Focus Ring 与点睛入口用强调蓝 `#1570EF`；对象语义色（Note 蓝 / File 绿 / Meeting 紫 / Folder 琥珀）只进入内容区 icon tile、标签与状态，**Sidebar 普通导航保持中性**，不把页面做成彩色 Dashboard。
  - **禁止**：大面积渐变、强发光、玻璃拟态、高饱和卡片墙、霓虹边框、满屏动漫装饰。
  - **桌面按压反馈**：`:active` 不再切换更深底色（防闪现），改由分层微缩动效承担（小图标 `0.96` / 常规按钮 `0.98` / 侧栏与菜单项与卡片 `0.99`，`100ms`；超宽表格行不缩放，遵循 `prefers-reduced-motion`）。

### 语义 Token 速查

| 语义 | 优先消费 | 说明 |
| --- | --- | --- |
| 画布 / 表面 / 侧栏 | `bg-canvas` / `bg-surface` / `bg-sidebar` | 纯白与极微冷灰叠层 |
| 文字与图标层级 | `text-text-primary` / `text-text-muted` / `text-text-subtle` | 图标继承 `currentColor` |
| 悬浮 / 选中 | `bg-bg-hover` / `bg-bg-selected` | 非主按钮默认走中性态 |
| 边框与焦点 | `border-border-button` / `border-border-row` / `--focus-ring` | 呼吸感细边 |
| 主操作按钮 | `--button-primary-bg` / `-hover` / `-active` / `-text` | 强调蓝 `#1570EF` |
| 对象身份色 | `--entity-{note,file,meeting,folder}` 及 `-soft` | 仅用于内容区与标签 |
| 业务状态 | `--status-*-bg` / `--danger-bg` / `--danger-text` | danger 仅用于错误、删除与不可逆动作（上传中非 danger） |

---

## 二、品牌资产与排版

- **主品牌**：`NUBBI`（中文名非必需 UI 元素）；字标深墨灰克制无衬线，禁彩虹/立体/泡泡字。
- **唯一 Logo 为 04 · 澄光极光章**。Sidebar、Auth、手机首页和 favicon 共用蓝 → 天青 → 翡翠绿满幅圆角底座与交叠 N 丝带。固定品牌色仅用于这套 SVG，禁止随主题改色或叠加白底、外框和圆角裁剪层。
- 页面复用 `NubbiBrand`。边长 ≤ 20px 或用作 favicon 时使用加粗竖柱、纯白斜带、无内描边的光学增强版。其他尺寸使用磨砂渐变斜带和细内描边的标准版。详见[品牌规范](../../docs/ui/rebuild-plan.md#21-品牌)。
- 产品使用「澄光极光章」和 `NUBBI` 字标，账号使用头像和用户名，导航使用 Lucide 图标，三者分离。
- **排版**：`--font-ui` 采用自托管 **`Inter Variable` + `MiSans VF`（按 `unicode-range` 分片）** 可变字体栈并回落系统字体，常用字重 `400 / 500 / 600`（无明确需求不增 `700+`，不引入装饰字体）。Desktop 常规 14px，Mobile 导航/列表/Sheet 常用 15px；紧凑列表复用 `--line-height-list`（字号 + 6px）与 `--icon-size-list`（行高 - 2px）；正文编辑器保持阅读行高；不全局负 letter-spacing。

---

## 三、基础组件与页面壳 Contract

- **组件唯一层**：`client/src/components/ui/`（基于 Base UI 原语的项目自有源码层）。禁止绕过共享层另造 Button/Input/Menu/Sheet，禁止引入 AntD 或重跑 `shadcn init`。
- **Button**：同层级 CTA 统一高度、内边距与来源；Primary 用 solid，Secondary 用 outline/ghost；Loading 保持原宽度、禁重复触发并加 `aria-busy`。
- **Input / Textarea**：全站统一复用 `components/ui/{input,textarea,password-input}.tsx`（`.nubbi-input`），静息带极轻纸面底影、聚焦走平滑柔环、统一接管浏览器自动填充底色、只读字段使用清冷浅底区分展示态；`Textarea` 默认关闭原生右下角缩放手柄。
- **Card / Panel**：内容容器而非营销 Banner；默认圆角 `8–10px`、极轻阴影；无真实 cover 时用轻量语义占位，禁随机装饰图。
- **Empty State**：分 `compact`（局部低高度、单 CTA，不压过主内容）与 `page`（独立空页引导）。
- **WorkspacePageShell**：笔记、文件、会议三大桌面一级路由统一复用 `client/src/components/layout/workspace-page/`（`WorkspacePageShell` / `Header` / `Toolbar` / `WorkspaceSearchInput`）：`工作区 / <模块>` 面包屑、`1160px` 居中、`38px` 细框图标、无计数中文大标题、浅底细边搜索框、`1px solid var(--border-row)` 底部分隔。
- **桌面列表操作**：单动作直接外露，不包一层「更多」菜单；多低频动作再收纳；图标按钮配 Tooltip 与 `aria-label`，危险动作直入独立确认。
- **Section Header**：同级区块保持一致字号、字重、图标视觉尺寸与间距。

---

## 四、Desktop 与 Mobile 双端模型

两端共享数据、controller、路由契约与 Design Token，**独立维护交互模型**；复杂行为差异拆为 `Shared Controller + Desktop Presenter / Mobile Presenter`，禁止塞进巨型 `isMobile ? ... : ...` 组件。

| 维度 | Desktop | Mobile（`< 768px`） |
| --- | --- | --- |
| 导航壳 | Sidebar（顶部品牌与底部账号分离，收起入口在 Sidebar 内）+ Content | **不渲染 Desktop Sidebar**；固定底栏「首页 / 笔记 / 文件 / 更多」（二级页隐藏，改用 Back/Title/Action Header） |
| 工具与浮层 | compact toolbar、Dropdown / Popover、hover reveal、Drag & Drop | Bottom Sheet（`components/ui/sheet.tsx`）、Press、Move 替代拖拽、独立搜索态 |
| 多选模式 | 按需列表选择 | 普通浏览不常驻 checkbox；长按或菜单进 Selection Mode（允许轻微手指漂移，行点击改选择，底栏换批量操作栏） |

### 触控热区、Sheet 与图标红线

| 场景 | 最小热区（Hit area） | 图标视觉尺寸（SVG） |
| --- | ---: | ---: |
| Header action | ≥ 44px | 20–21px |
| Bottom Nav item | ≥ 56px 高 | 20–22px |
| List trailing / Tree action | ≥ 40–44px | 18–20px |
| Sheet row | ≥ 48px | 20px |
| Desktop toolbar | 28–32px | 14–16px |

- **Icon Contract**：业务图标统一 `lucide-react`，第三方品牌标识用 `react-icons`（禁手绘 SVG）。热区、layout box、SVG size 分离，**禁止用 `translate-y` 或负 margin 修基线**，业务端不同时覆盖 Button 内部 SVG 尺寸。
- **Sheet 红线**：复用 `components/ui/sheet.tsx`（Base UI Drawer），禁止手拼 `fixed div + overlay`；`Drawer.VirtualKeyboardProvider` **必须在 `Drawer.Root` 内部**；Filter Sheet 默认临时选中后一次 Apply；处理 safe area、软件键盘 inset、`100dvh` 与 `prefers-reduced-motion`。
- **可访问性与输入法**：图标按钮必有 `aria-label`；复选框保三态；中文输入组合态 Enter 不提交，重命名防 Enter 后 blur 二次提交；Portal/Sheet/Dropdown 点击不冒泡至行点击。品牌组合只朗读一次 `NUBBI`，隐藏字标时仍保留可访问名称。

---

## 五、UI 提交前门禁

UI 变更必须先对照 `.agent/skills/review.md` 完成静态 Review（直写远端工具前移至写入前），再执行 lint / build / Preview；**严禁将构建/部署成功等同于视觉验收通过**。
