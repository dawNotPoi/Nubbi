# Nubbi UI 重构计划

> 状态：桌面端主体已落地；2026-12-19 正式启动手机端适配（`< 768px`）与可复用多设备编辑器打磨，平板端延后
> 当前实施分支：`dev/out`
> 原则：先冻结底座与共享移动壳，再打通主题与逐模块落地，最后统一审查与验证；桌面端保持零回归。

## 1. 目标

本轮重构不是继续微调旧的蓝白灰界面，而是把已经确认的设计方向系统化落地：

- 保留 Nubbi 作为产品主品牌名。
- 全站统一使用已确认的 **04 · 澄光极光章**，侧栏、认证页、手机首页和站点图标同源。
- 视觉基底统一采用 **Clarity 白·灰·蓝叠层色彩体系**（纯白画布 `#FFFFFF` + 极微冷灰侧栏 `#F9F9FA` + 同色内嵌与选中灰 `#ECEEF2` + 四级图文同阶黑灰 + 高饱和强调蓝 `#1570EF`），小面积对象色保留蓝、青绿、紫、琥珀用于对象身份与状态。
- UI 具备轻二次元、陪伴感，但主体仍然是现代生产力工具，而不是游戏界面或营销页。
- Desktop 与 Mobile 保持两套 interaction model，共享数据、controller、Design Token 与基础组件。
- UI 重构不改变权限、保存、删除、恢复、上传、入会校验等既有业务语义。

## 2. 已冻结的设计决策

### 2.1 品牌

- 产品名：`NUBBI`。
- 唯一 Logo 为 **04 · 澄光极光章**。纯矢量 SVG 采用 `0 0 64 64` 画布和满幅圆角底座（`rx=16`），从蓝 `#1D4ED8`（0%）过渡到天青 `#0EA5E9`（52%）和翡翠绿 `#10B981`（100%）。左上叠加柔光，半透磨砂竖柱与白色斜带交叠成 N。
- 侧栏、认证页、手机首页、应用图标及大图使用标准版。两柱宽 9.5，斜带为白至浅蓝的半透明渐变，保留 1.5 单位白色内描边。
- 边长 ≤ 20px 或用作 favicon 时，切换至同源光学增强版。保留底座和柔光，竖柱加宽至 10.5，斜带改为纯白，去掉内描边。其余尺寸使用标准版。
- 页面通过 `NubbiBrand` 组合图形与可选的 `NUBBI` 字标。仅可调整尺寸、位置、留白和组合方式。图形不随主题换色，不外套白底、边框或圆角裁剪层。
- 中文品牌名不是必须元素。UI 默认使用 `NUBBI`，不强制展示“拾光笔记”。

### 2.2 视觉语言

关键词：

`Clarity` / `Light` / `Focused` / `Balanced` / `Companion-like` / `Modern productivity`

- 2026-12-09 色彩口径更新：全面落地 **Clarity（澄明）白·灰·蓝叠层色彩体系**（详见 `.agent/skills/clarity-ui-color-system/SKILL.md`），仅调整色彩层级与交互状态色，保留全部既有字体、字号、圆角、间距与布局规范。
- 空间背景采用「纯白画布 `#FFFFFF` + 极微冷灰侧栏 `#F9F9FA` + 同级浅灰内嵌/选中槽 `#ECEEF2`」的低对比平衡；浮起卡片与弹层同样为纯白 `#FFFFFF`，通过细边框（`#EFEFF1` / `#E4E6EA`）与微冷墨影区分层级。
- 文字与图标严格四级同阶（`#18191B` / `#575B63` / `#8A8F99` / `#B8BCC4`），图标统一消费 `currentColor`，侧栏常态导航图文使用 L2 `#575B63`，悬浮与选中同步提亮至 L1 `#18191B`。
- 彩色用于主操作强调蓝（`#1570EF`）、品牌、对象身份、状态与少量快捷动作，不用于所有 hover / selected。
- 不使用大面积高饱和渐变、玻璃拟态、霓虹发光和厚重 3D。
- 陪伴感主要来自圆润比例、柔和插画和局部小表情。不将标志的蓝绿渐变与磨砂效果延伸到页面背景或业务控件。

#### 2.2.1 桌面外观偏好（2026-12-16）

本方案各节和各模块所列的固定亮色色值均为「澄明 · 浅色」默认基准。首次使用、旧版升级和恢复默认都保持这一组合，包括操作系统已开启深色的情况。

桌面左下角「账户菜单 → 外观」提供两组独立单选。显示模式有浅色、深色、跟随系统，配色预设有澄明、柔白、墨绿、暖纸。预设缩略图随明暗切换，呈现侧栏、选中项、画布、卡片与强调色指示。点选立即应用，保持菜单打开以供比较，允许键盘操作和一键恢复默认。切换模式保留配色，切换配色保留模式。

| 预设 | 浅色侧栏 / 画布 / 卡片 | 强调色方向 | 深色方向 |
| --- | --- | --- | --- |
| 澄明（默认） | `#F8F9FB` / `#FFFFFF` / `#FFFFFF` | 澄明蓝 `#1570EF` | 微冷炭灰与实蓝主按钮 `#1570EF` |
| 柔白 | `#F1F3F5` / `#FAFAFA` / `#FFFFFF` | 澄明蓝 `#1570EF` | 中性灰，减小文字与底色的反差 |
| 墨绿 | `#F8F9FB` / `#FFFFFF` / `#FFFFFF` | 森林墨绿 `#1B5E4B` | 微冷炭灰与深墨绿主按钮 `#1D735A` / `#73D6B3` 浅绿强调 |
| 暖纸 | `#F3EFE8` / `#FCFAF6` / `#FFFFFF` | 森林墨绿 `#1B5E4B` | 暖灰画布、暖色文字与深墨绿强调 |

预设共同保留品牌标识、对象与状态色语义及布局（澄明与柔白使用澄明蓝，墨绿与暖纸使用森林墨绿）。全局 Token 同步覆盖侧栏、正文、菜单与弹窗、表单、代码高亮、状态、标签及会议控件。照片、视频、屏幕共享、用户内容的显式颜色和品牌原图保持原样。保存范围和系统联动见[客户端基础设施](../infrastructure/PRD.md#外观偏好)。2026-12-25 更新：手机端同步启用所选显示模式（浅色 / 深色 / 跟随系统）与四套内置预设（澄明 / 柔白 / 墨绿 / 暖纸，采用 `2×2` 网格），并在「更多」Sheet 提供精简外观切换入口；自定义配色面板与自定义色组暂保留在桌面端。

**自定义配色**

桌面工作区共用一层页面背景。正文容器透明，侧栏作为独立前景叠在页面上。悬停、选中、卡片、置顶工具栏和浮层仍按自身职责显示，置顶区使用页面底色遮住滚动内容。「外观 → 自定义配色」提供三项取色。

| 选项 | 作用范围 |
| --- | --- |
| 页面背景 | 整页底色，直接透过首页、笔记、文件和会议的正文容器显示 |
| 侧栏前景 | 侧栏面板、目录行及其交互层次，独立于正文中的搜索框、代码块和卡片 |
| 强调色 | 主操作、链接、选择指示与焦点提示，保留危险操作、对象和状态的识别色 |

取色面板靠右显示，保留侧栏与当前页面的真实亮度。点击色块选择编辑对象，可拖动色盘、调整色相、用键盘微调或填写十六进制色值（3 或 6 位，可带 `#`）。输入不完整时保留最后一次有效的预览，提示修正并禁用应用。可以单独还原当前项。「应用」保存本次配色，取消、关闭、点击面板外或按 Escape 均放弃草稿。收起的侧栏在试色时保持展开。

页面与侧栏各自根据亮度确定文字、图标与交互层的明暗，主按钮保留用户选色并自动匹配字色。链接、焦点与选中指示在对比不足时使用同色系可读色。更改一种颜色不要求用户重配其他项。浅色与深色各保留一套自定义配色；未设置的一侧沿用所选预设。切回预设或恢复默认保留已保存的自定义色，便于在「自定义」与内置预设间直接比较。

自定义配色的表面层次以页面底色为基准，卡片、分隔线与悬停色只带少量同色调。侧栏仅在选中行的小图标和浅色衬底使用强调色，普通目录保持中性。正文、侧栏标题和按钮文字以至少 4.5∶1 为对比目标，按钮白字满足目标时优先保持白字。对于中间亮度的侧栏，悬停和选中层向远离文字亮度的方向调整。取色盘内提供常用色，相同位置的页面与侧栏候选可配套使用。

### 2.3 语义色目标

下列值为当前实施基准，业务组件只消费 Token，不直接写原始色值。

| 角色 | 基准值 | 用途 |
|---|---:|---|
| Primary / Note | `#1570EF` | 主操作、笔记、focus、链接（Hover `#0E5FD8` / Click `#0A4EB8` / Soft `#EFF6FF`） |
| File | 现有 `--entity-file` | 文件、上传成功、文件相关快捷动作 |
| Meeting | 现有 `--entity-meeting` | 会议、协作 |
| Folder / Reminder | 现有 `--entity-folder` | 文件夹、提醒、温暖辅助强调 |
| Success / Warning | `#027A48` / `#B54708` | 成功与警告业务状态（浅底 `#ECFDF3` / `#FFFAEB`） |
| Danger | `#E5484D` | 删除、错误、不可逆动作（浅底 `#FEF3F2` / Hover `#FEE4E2`） |

Sidebar 普通导航图标保持中性，不按模块长期染成蓝 / 绿 / 紫；对象色主要进入内容区与快捷动作。

## 3. 明确暂不做的功能

本轮不得为了匹配概念图而新增没有业务契约的功能。

- 首页暂不新增“新建文件夹”快捷动作。
- AI 对话入口：保留未来扩展位置，本轮不实现。
- 扩展便签 / Sticky Note：保留未来扩展位置，本轮不实现。
- 全局搜索：如果现有代码没有统一搜索契约，本轮不放置不可工作的搜索框。
- 首页笔记卡展示真实正文摘录、标签和编辑信息，不放封面或示例占位图。

当前首页快捷动作只允许真实存在且可完成的任务：

1. 新建笔记
2. 上传文件
3. 创建会议

## 4. 目标组件架构

```text
Nubbi Brand Assets
        ↓
Nubbi Semantic Tokens
        ↓
client/src/components/ui        项目持有源码
        ↓
Base UI primitives              交互底座
        ↓
Shared controller / contracts
        ↓
Desktop Presenter / Mobile Presenter
```

2026-09-21 用户要求完成剩余迁移并移除 Ant Design。保留已有源码组件与主题，手动接入 shadcn/ui Base UI 配置，不重新初始化；迁移与验收见 [全量迁移计划](./antd-removal-plan.md)。

## 5. 分阶段实施

### Phase 0 — 品牌资产冻结

**目标**：先固定所有页面共同依赖的品牌资产。

任务：

- `client/src/components/brand/NubbiBrand.tsx` 维护两种 SVG 光学尺寸。每个实例用 `useId()` 隔离渐变引用，可单独展示图形或搭配字标。
- 浏览器优先使用 `client/public/favicon.svg`，以 `brand/nubbi-favicon-64.png` 作为 PNG 备选。两者均使用光学增强版。
- 从标准版生成 `client/public/brand/` 下的 180px Apple 触屏图标和 192px、512px 应用图标。独立窗口清单提供 64px、192px、512px PNG，社交分享复用 512px 图标。
- HTML 默认 `theme-color` 与清单 `theme_color`、`background_color` 均为 Clarity 白色 `#FFFFFF`。应用启动后沿用用户的外观偏好。

验收：

- 16 / 20px 下 N 的两柱和斜带清晰，24 / 32 / 48px 下可见标准版的磨砂层次与完整圆角。
- 侧栏、认证页、手机首页和错误页的品牌组合无额外套框，同页多实例不串色。单独显示图形时仍有可访问名称。
- favicon、应用图标和分享图均来自同一套 SVG，不再引用旧图标。

建议 commit：

`feat(brand): adopt the NUBBI aurora mark`

---

### Phase 1 — Design Token 重构

全站紧凑界面的字号使用五档：10 / 12 / 14 / 16 / 18px，对应 `text-2xs / text-xs / text-sm / text-base / text-lg`。字号、五档中性交互底色和按下动效的数值统一维护在 `client/src/theme.css`。紧凑列表的文字行高取当前字号加 6px，配套图标边长取行高减 2px，按钮热区独立设置。Sidebar 的计数用 10px、辅助说明用 12px、标题与空记录用 14px。

交互底色按列表悬停、长驻选中、选中再悬浮与聚焦、工具悬停取值；**点击（`:active`）不再切换更深背景色**，避免瞬时闪暗，改由分层按压微缩动效反馈（纯图标 `pressable` 启用 `96%`、常规按钮与工具启用 `98%`、侧栏导航/目录行/菜单项/卡片启用 `99%`，统一 `100ms`；超宽表格行不做整行缩放）。禁用、加载中和减少动态效果时跳过缩放。

全站中性交互复用这套色阶与动效规则。卡片在悬停时使用轻灰底色与加深细边；普通列表行与菜单项使用列表色阶，独立按钮与工具使用透明墨水悬浮色阶。键盘聚焦保留焦点环，禁用或加载中的控件不触发按下动效。主操作与危险操作继续使用各自的语义色。

- **目标**：把 Clarity 白·灰·蓝叠层色彩体系转为全站统一的语义 Token 约束（纯色彩落地，不改变既有字号、圆角、间距和按下动效）。

任务：

- 更新 `client/src/theme.css`：
  - 引入 12 级微冷灰原色（`#FFFFFF` ~ `#18191B`）、5 级 Alpha 透明墨水轨道（`rgba(18, 22, 33, 0.028 ~ 0.135)`）与强调蓝原色；
  - 建立空间背景阶梯：主画布与浮起表面 `--canvas` / `--surface`（纯白 `#FFFFFF`）、侧栏底色 `--sidebar` / `--surface-subtle`（极微冷灰 `#F9F9FA`）、内嵌面板与长驻选中 `--bg-panel` / `--bg-selected`（柔和浅灰 `#ECEEF2`）；
  - 建立四级图文同阶前景色：`--text-primary`（`#18191B`）/ `--text-muted`（`#575B63`）/ `--text-subtle`（`#8A8F99`）/ `--text-placeholder`（`#B8BCC4`），图标统一消费 `currentColor` 或同阶语义变量；
  - 建立四态背景色阶与分层点击动效：行级容器按 `[data-surface]` 区分实色悬停（白底 `#F5F6F8`、侧栏 `#F3F4F6`）、长驻选中（`#ECEEF2`）、选中再悬浮（`#E4E7ED`）；独立工具与图标按钮消费 Alpha 透明墨水轨道随底色自动往上堆叠；所有控件在 `:active` 时不再切换更深底色，改用 `96% / 98% / 99%` 分层微缩动效；
  - 统一高饱和强调蓝：将 `--brand`、`--primary`、`--button-primary-bg` 及 `--workspace-primary` 收敛到 `#1570EF`（Hover `#0E5FD8`、Active `#0A4EB8`、纯白反白文字 `#FFFFFF`），浅蓝次强调采用 `#EFF6FF` / `#DBEAFE` / `#BFDBFE`，Focus Ring 使用 `rgba(21, 112, 239, 0.24)`，同步更新 Danger / Success / Warning 状态色与细边框（`#EFEFF1` / `#E4E6EA` / `#CFD3DC`）；保留 `@media (prefers-contrast: more)` 兜底；
- 明确：
  - canvas / surface / sidebar / bg-panel；
  - text primary / muted / subtle；
  - border / hover / selected；
  - brand / primary；
  - note / file / meeting / folder / optional accent；
  - status / danger；
  - shadow / radius。
- `tailwind.config.js` 只映射语义 Token。
- 清理业务组件与基础控件内残留的硬编码 `bg-white` / `#ffffff`，统一消费语义 Token。

验收：

- hover / selected 仍是中性语义。
- Sidebar 不因模块色变成彩色导航栏。
- 所有新颜色均有角色名，而不是 `blue-500` / `purple-500`。

建议 commit：

`refactor(ui): align nubbi semantic design tokens`

---

### Phase 2 — 基础组件统一

**目标**：让后续页面重构不再重复造样式。

优先组件：

- Button
- Input / PasswordInput
- Card / Panel
- SectionHeader
- EmptyState
- Badge / StatusPill
- Sheet / Dialog
- Sidebar nav item
- Mobile bottom nav
- Search field

任务重点：

- 全站共享 Button 的 `primary` 在可用时使用不透明的高饱和强调蓝（`#1570EF`）、纯白文字（`#FFFFFF`）与小圆角。登录、创建、保存及弹窗确认使用同一套按钮色，悬停加深至 `#0E5FD8`，按下保持底色稳定并通过轻缩动效反馈，禁用时弱化显示。系统要求更高对比度时继续加深主蓝底色。链接、复选框和日历选中态继续使用各自的强调色。
- 桌面列表从共享 Button 选择层级和尺寸：页头主操作使用 `primary/lg`，工具栏筛选使用 `filter/toolbar`，常显行内操作使用 `secondary/default`，更多菜单使用 `ghost/icon`。筛选按钮提供独立轮廓和选中、展开、聚焦反馈；页面只负责排列。
- 纯白内容区使用近黑正文、高饱和蓝色主操作和克制的危险色。次要操作常态透明。桌面会议议程使用纯白画布与浅灰内嵌底，日期采用中性灰，「今天」与「进行中」使用浅蓝底标签。「进入会议」常态使用浅蓝填充（`#EFF6FF`）、浅蓝细边（`#BFDBFE`）与主蓝图文（`#1570EF`），悬停反转为实色强调蓝底与反白图文，键盘聚焦显示独立焦点环。描边按钮悬停保持不透明浅面底色，不透出下层灰底。入会确认使用蓝底白字主按钮。侧栏使用 Clarity 低对比微冷灰与五态叠层交互色阶。
- 统一 icon visual box / hit box。
- 鼠标悬停在可点击的原生按钮、按钮语义控件和菜单项上时统一显示手型；禁用项显示不可点击指针。规则集中在基础控件样式，保留个别不可操作展示项的显式覆盖，不在业务页面逐个补 `cursor-pointer`。
- EmptyState 提供 `compact` 与 `page` 两种密度。
- 桌面共享 `Modal` 和手机 `Sheet` 的默认遮罩使用 `--modal-backdrop`，浅色为 `rgb(15 23 42 / 0.22)`，深色为 `rgb(0 0 0 / 0.52)`。桌面允许调用方用 `overlayClassName` 覆盖，嵌套创建弹窗可将父层遮罩设为透明。手机底部抽屉统一使用 `--shadow-sheet` 冷墨投影与 `--radius-sheet` 顶部圆角。
- Card 不依赖统一假封面；支持真实 cover 与无 cover 两种 presenter。

验收：

- 同级操作在不同页面不再因控件来源不同而出现高度差。
- Desktop toolbar 28–32px；Mobile touch target ≥ 44px。
- Button、菜单、下拉选项及业务页面的原生按钮均有一致的指针反馈；禁用项不会误示可点击。

建议 commit：

`refactor(ui): consolidate nubbi primitives`

---

### Phase 3 — Auth 门面重构

**目标**：先把品牌最完整的场景落地。

范围：

- Login
- Register
- Forgot password
- Reset password

Desktop：

- 使用已确认的左右分栏语言。
- 左侧负责品牌氛围：Logo、简短品牌文案、柔和场景插画或渐变背景。
- 右侧为清晰 Auth card。
- 不重复出现多个强 Logo；主品牌区与表单区需要有主次。

Mobile：

- 不强行保留 Desktop 左侧视觉面板。
- 以 Logo + Auth card 为主，保留轻量背景氛围。
- 键盘弹出时不能遮挡主要提交操作。

验收：

- Login / Register / Reset 使用同一套 Brand Lockup、Input、Button。
- Loading / validation / error / disabled 状态完整。
- 不改变 Better-Auth 业务流程。

建议 commits：

`refactor(auth): introduce nubbi branded auth shell`

`style(auth): align register and recovery flows`

---

### Phase 4 — App Shell 重构

**目标**：把品牌和导航真正放回应用。

#### Desktop Sidebar

2026-12-21 更新。侧栏和首页继续复用 `theme.css` 与共享控件，保留 Clarity 强调蓝、Inter Variable 与 MiSans VF。

桌面侧栏从上到下依次为固定品牌、「首页 / 文件 / 会议」主导航、分隔线、兼作笔记库入口的「笔记」目录树头和固定账号区。文件保留上传数徽章。「笔记」展开后，只有其子目录滚动。内容超出可用高度时，在侧栏右侧留白中显示全站样式的原生纵向滚动条，支持滚轮和拖动滑块。目录行与标题保持同宽。

- 默认宽度 264px，允许 240–400px；低高度窗口不让长目录推走账号。顶部使用「澄光极光章」与 `NUBBI` 字标，和认证页、favicon 同源。
- 主导航与「笔记」树头字号 14px、最小高度 34px，行内图标与文字垂直居中。「笔记」字重 500，点击标题进入笔记库，沿用主导航当前页选中态。在「会议」下方以 1px 中性分隔线区分目录，分隔线上下各留 10px。
- 树头左侧静息显示笔记图标，悬停或聚焦整行时在原位替换为折叠箭头。箭头独立切换展开状态，保留键盘焦点和读屏提示。悬停或聚焦整个笔记分区即显示行末「＋」。触屏始终显示折叠与新建按钮，按钮热区 44px，触屏主导航最小高度 44px，树头及目录行最小高度 52px。
- 树节点与「暂无子笔记」空行字号 13px、最小高度 32px。根目录为空时显示整行可点的「新建笔记」，复用根级创建操作。所有笔记均可展开，静态空行与同层笔记对齐，无背景和操作。各层背景同宽，仅行内内容逐级缩进 12px，窄侧栏中限制最大缩进，以保留行内按钮空间。
- 行内取消「更多」菜单，hover 后直接显示「创建子笔记 / 删除」图标按钮，继续调用原草稿弹窗和移入回收站业务链；草稿弹窗打开期间保持悬浮侧栏可用。
- 笔记标题单行展示，超出可用宽度时溢出隐藏并以省略号截断；拖动预览同样单行截断。悬停操作区以当前行底色覆盖标题右侧，仅占按钮自身高度，标题不重排抖动。完整标题保留原生 title 提示。
- 回收站入口放在笔记库工具栏。仅在拖动侧栏笔记时，在账号区上方显示「移入回收站」虚线落点。账号独立分隔，头像、名称和菜单指示对齐。账号菜单呈现真实姓名与邮箱，保留全部原有操作及注销验证。
- 保留根级拖放、移入父笔记与拖入回收站的业务语义，拖放颜色使用共享 focus / danger Token，阻止目标规则不变。拖动子笔记到树头时，根级落点高亮优先于「笔记」导航行的选中与悬停底色。
- 调整宽度的分隔线为 1px，热区 8px，支持左右键和 Home / End。桌面侧栏收纳后，鼠标在正文左缘 24px 内停留 60ms 即开始滑出抽屉；离开后延迟 250ms 向左滑回。固定侧栏点击收起时也向左滑回。面板全程保持可见，完全退出后隐藏；偏好减少动态效果时直接切换。收纳抽屉绝对定位于工作区内容容器，触发区相对内容左缘计算。桌面抽屉顶部紧贴公共 Header 下沿，与 Header 共用高度变量。抽屉底边与工作区底部相距 4px，高度由上下边距自动决定，左缘触发区只覆盖抽屉所在的垂直范围。短目录时账号区靠底，长目录时滚动笔记目录，过矮时允许整个抽屉滚动以访问底部账号。预览时正文保持原位，固定后侧栏占用布局宽度。浮层沿用共享阴影与圆角。
- 加载、空态、错误、重试和工具提示统一中文；仅目录内容滚动，状态保持在对应层级。开发时目录私有 Hook 结构调整通过局部 refresh reset 重建，避免旧状态槽导致错误页。
- 目录新建、展开和行内操作共用紧凑图标按钮规格：桌面 28px 方形背景内居中显示 18px 图标；触屏使用 44px 热区和同尺寸图标。加载图标沿用同一尺寸。顶部收起与固定按钮在 32px 方形背景中居中显示 20px 图标，并使用共享 Tooltip。
- 账号菜单继续使用共享 DropdownMenu；原账号弹窗、退出和注销验证流程不变。按钮样式仍只消费共享 Token，不新增平行控件。
- 侧栏和分隔线使用 `--sidebar`、`--border-row`。导航与目录行的文字、图标从 `--text-muted` 在悬停或选中时切换至 `--text-primary`。「笔记」树头保持 500 字重，其余导航和目录行保持 400 字重。悬停、选中及选中后悬停分别使用 `--bg-row-hover`、`--bg-selected`、`--bg-selected-hover`。键盘聚焦显示蓝色焦点环。行内工具沿用共享按钮反馈，折叠箭头与静息图标在 150ms 内交替淡入淡出。按下时导航、目录行与菜单项缩至 99%，纯图标按钮缩至 96%，松开恢复。启用减少动态效果时跳过缩放和过渡。

#### Mobile Shell

- 视口宽度小于 768px 时启用手机壳，包括缩放产生的 767px 与 768px 之间的小数宽度。沿用「首页 / 笔记 / 文件 / 更多」，不渲染桌面侧栏。
- 「澄光极光章」与 `NUBBI` 字标可出现在 Home 顶栏，不占据 Bottom Nav。
- 二级页继续隐藏 Bottom Nav。

验收：

- 品牌、账号、导航三个角色清楚分离。
- Sidebar 不再出现“所有模块各一种颜色”的碎片感。

建议 commits：

`refactor(shell): separate brand account and navigation`

`style(shell): align mobile and desktop brand presence`

---

### Phase 5 — Home 工作台重构

当前首页以[首页 PRD](../home/PRD.md#2026-12-25-多模型共识重构口径desktop--mobile-唯一生效标准)为准（2026-12-25 多模型共识定稿）：采用统一 `resolving → launchpad | active` 状态机与共享议程筛选。全空态取消 180px 空态砖块与重复动作按钮，直接于画布呈现无外框「快速开始」三入口；活跃态桌面页头提供「新建笔记 / 创建会议 / 上传文件」三枚真实操作，内容区按「全宽横向最近笔记（保留 20px 头像与全容器断点宽度公式）+ `@container ≥ 880px` 下 `1.10fr / 0.90fr` 近期会议 | 最近文件双栏（`< 880px` 堆叠）」排布，满载在 `1280×800` 与 `1440×900` 均首屏全显。首页不展示存储空间用量，桌面双栏以 `items-stretch` 配合 `4×60px` 会议行与 `5×48px` 文件行比例保证加载、空态、不等条目与满载态左右卡片上下齐平（`0px` 高度差）；局部空分区统一为内凹静默卡（独立/堆叠时桌面 `72px`、手机 `56px`）并隐藏 `查看全部`。手机端移除顶栏「＋」与 `CreateSheet`、移除底栏重复上传与存储条，采用置顶去重进行中横幅 + 三宫格垂直快捷启动区 + 单列紧凑卡片流。深色实蓝主按钮在内置深色预设下精准限定于按钮选择器（`#1570EF → #0E5FD8` + 纯白字），浅色次强调蓝字校准为 `#0E5FD8`（`5.29:1` AA）。以下为历史方案。

2026-11-22 的方案使用横向笔记与纵向会议。桌面使用问候区、低饱和蓝色主按钮与稳定彩色标签（覆盖初版全灰）、等宽横向笔记卡片（两行正文、真实标签、账号头像、编辑时间）及右侧随溢出出现的渐隐；会议采用中性日期块纵向列表，标题、「创建会议」按钮与内容放入统一边框容器；空态保留约 180px 内容区和居中提示，保留邀请与进入流程。手机保留独立列表和 Sheet。概念图参与者头像没有接口数据，不进入实现。

第二版已确认：最近五篇笔记采用首篇跨两列「继续编辑」+ 四篇普通卡片，使用真实正文摘录，移除灰条与折角、减轻阴影；会议卡片保持。数据与失败口径见首页 PRD「第二版：内容层次优化」。

最新调整：近期会议恢复为最近编辑下方的独立卡片区，替代淡紫提示条；白色纸面、淡紫日期区与笔记卡片保持一致。空状态也使用紧凑卡片，加载与错误独立呈现。

2026-09-29 已确认落地方向：**轻盈内容书架**（`home-content-library-concept-2026-09-29.png`）。本节旧横向卡片建议由本段取代：桌面使用「我的空间 + 顶部真实快捷操作 → 淡紫会议提示条 → 最近编辑网格」；白色纸面卡片恢复作者头像与名称，轻中性顶部条和折角，不使用笔记图标。首页局部主动作采用青绿，上传采用琥珀点缀，会议采用淡紫；具体状态与业务契约以 `docs/home/PRD.md` 为准。手机仍使用独立列表和 Sheet，不渲染桌面侧栏。

**目标**：用户一进入系统首先看到“接下来做什么”和“继续哪篇内容”。

#### Desktop

建议结构：

1. Greeting：根据客户端时间显示早上 / 下午 / 晚上问候 + 用户名。
2. 真实快捷动作：新建笔记 / 上传文件 / 创建会议。
3. 最近编辑：页面主内容。
4. 近期会议：次级内容。

最近笔记：

- 保留横向卡片，但降低营销感。
- 真实 cover 存在时显示；没有 cover 时使用轻量语义占位，不随机塞装饰图。
- 标题至少保留足够辨识空间。
- 重复作者头像不是必要信息时可弱化。
- 修复任何固定渐隐遮罩导致首张卡片发白的问题。

近期会议：

- 有会议：显示列表。
- 无会议：首页只显示 compact empty state，不允许大面积空状态成为视觉主角。
- `创建会议` 只保留一个主要入口，避免同一区域重复 CTA。

#### Mobile

- 保留已认可的 Mobile Home interaction。
- 首页顶栏复用统一品牌组合，保留现有导航结构。
- 快捷动作数量与真实功能一致。

验收：

- 首页第一视觉重心是最近内容，而不是空状态。
- 不新增假搜索 / 假功能。

建议 commits：

`refactor(home): establish nubbi workspace hierarchy`

`style(home): refine recent content and meeting states`

---

### Phase 6 — Notes / Files / Meetings 桌面工作区页面容器统一

2026-12-09 已确认口径：笔记、文件、会议三个桌面工作区一级路由共用共享容器组件 `client/src/components/layout/workspace/`（`WorkspacePageShell`、`WorkspacePageHeader`、`WorkspacePageToolbar`、`WorkspaceSearchInput`），切路由时顶栏、内容宽度、页头基线与工具栏底线像素级对齐；内容画布保留各自特色（笔记采用轻目录；文件保留目录面包屑、拖拽与分页；会议保留日期时间轴议程）。

- 首页与笔记、文件、会议共用 `WorkspacePageShell` 与 `WorkspacePageHeader`，由外层工作区提供唯一的 `main`。首页省略面包屑和图标，问候与其他页标题共享 38px 高的标题行、28px 字号、600 字重及 20px 下间距。页头操作高 36px，工具栏常规控件高 32px。首页「查看全部」链接最小高度 32px，文件底栏上传按钮高 28px。手机保留独立布局和至少 44px 的触控热区。
- 桌面笔记库、文件、会议和回收站的整页空态至少高 300px，空间充足时在剩余区域居中。共享空态上下留白 48px、左右留白 16px，元素间距 12px。中性图标使用 48px 见方的浅底细边圆角框，内边距 12px、描边 1.6。回收站侧面板收为 40px 见方、内边距 10px。标题使用 14.5px、500 字重，按需在下方显示 13px 辅助提示。局部分区可通过 `--empty-min-height` 调整最小高度。手机 `MobileListState` 的纯文字空态至少高 240px，带图标的空态保持 260px。
- 手机 `MobileListState` 与桌面密钥目录沿用中性图标框和 14.5px、500 字重的主标题。图标框边长 48px、圆角 12px，使用 `--surface-subtle` 浅底、`--border-row` 细边和 `--text-subtle` 图标。手机图标边长 24px、描边 1.6，文件空目录保留「新建或上传」描边按钮。
- 笔记库空目录显示「暂无笔记」，回收站显示「回收站为空」，标签目录显示「暂无标签」。搜索或筛选无结果显示「未找到匹配结果」。桌面笔记库、文件、会议和密钥管理的空态使用中性图标、标题和提示引导至页头主操作，保留失败重试与清除筛选入口。笔记列表有内容时独立滚动。标签库和桌面回收站没有可选条目时收起多选工具，已选条目仍可操作。保留恢复限制和删除确认。
- 顶栏面包屑：三页统一渲染 `工作区 / 笔记`、`工作区 / 文件`、`工作区 / 会议`。
- 内容容器：统一居中最大宽度 `1160px`，内边距 `28px clamp(24px, 3.5vw, 48px) 56px`。
- 页头规范：`38px × 38px` 中性细框图标容器（`--surface-subtle` 底 + `1px solid var(--border-default)` + `--text-primary` 线性图标）+ `28px` 中文标题（「笔记」「文件」「会议」），标题旁不展示计数；文件页移除存储限额展示（留待后续规划），主操作为「上传文件」（`primary`），「新建文件夹」作为次级操作。
- 页头次级按钮通过 `secondaryVariant?: "outline" | "ghost"` 统一封装控制，默认采用 `outline`（白底细边），与主蓝 CTA 形成清晰层级。
- 工具栏单行内容高 `44px`，窄屏允许换行，底部 `1px solid var(--border-row)` 分割线；搜索框统一使用 `WorkspaceSearchInput`（极浅 `#FAFAFB` 底 + `1px solid var(--border-default)` outline 框，悬停加深边框，聚焦显蓝环）；文件页类型筛选统一使用共享 `DropdownMenu`，文件页保留原表格密度（表头 `36px / 12px`、行高 `46px`）。

**目标**：让最核心的记录流程完整进入新设计系统。

Desktop：

- 笔记库用轻目录承载树形笔记，页头「新建笔记」与首页共用 `SquarePen` 图标，次级操作采用 ghost。搜索常驻，右侧放筛选、排序和回收站。常规桌面根行高 54px，子行高 44px，标签紧跟标题。容器宽于 565px 时，展开箭头使用左侧页边留白，根级图标与搜索框左缘对齐，时间靠右贴近操作列。更窄时列表收回内容区，时间在标题下方左对齐。目录独立滚动，批量栏在底部占用独立空间。
- 笔记筛选与属性保留「收件箱 / 正常 / 已归档」。桌面和手机笔记列表、手机首页最近笔记及回收站仅标记「收件箱」和「已归档」。常规笔记（`active`）不显示状态点或状态文字。
- 文档图标与复选框使用同一位置，仅实际选中的行常驻勾选。其他行仅在悬停或键盘聚焦时显示空框或半选，半选使用中性轮廓。层级、筛选和批量范围见[笔记 PRD](../note/PRD.md#笔记库与编辑页导航)。
- 笔记回收站从右侧打开，面板保留目录上下文。标题、图标、恢复、永久删除共用首行中心线。两个操作直接用中性图标和提示，危险操作单独确认。
- Note identity 色只进入 icon / small accent / status，不染 selected row。
- 保留目录树、rename、move、delete、selection 等现有语义。

Mobile：

- 保持「最近 / 目录」。
- 保持独立 Search / Filter Sheet / Selection Mode。
- Note Detail 保持 focused editor。
- 品牌标识不进入编辑器正文区，避免干扰内容。

验收：

- 从 Home → Notes → Detail 的视觉语言连续。
- Keyboard / IME / rename / selection 无回归。

建议 commits：

`refactor(notes): align library with nubbi design system`

`style(notes): polish editor and mobile note flows`

---

### Phase 7 — Files 重构

**目标**：统一文件对象色、操作密度和移动端任务路径。

Desktop：

- File toolbar / row / quota / pagination / empty state 使用统一 primitives。
- 文件类型色来自 semantic token。
- Drag & Drop、context menu、selection、rename 行为不变。

Mobile：

- 保持 Search / Filter Sheet / Action Sheet / Selection Mode。
- 文件夹与普通文件用中性图标槽内的不同图形区分，上传任务用主蓝角标提示。

验收：

- 上传中不是 danger 红色。
- 移动 / 删除 / 下载 / 分享保持原业务确认和权限链。

建议 commit：

`refactor(files): align manager with nubbi design system`

---

### Phase 8 — Meetings / Trash / Secondary Pages

**目标**：收掉剩余旧视觉。

范围：

- Meetings
- Meeting management
- Trash
- Meeting Lobby
- Account / token / avatar dialogs
- 其他仍使用旧视觉的辅助页面

规则：

- Meeting violet 只承担对象身份和状态，不把整页染紫。
- 会议路由使用共享 `TabsList` 的 `underline` 样式。选中线随标签的位置和宽度过渡，键盘沿用 Base UI 导航；系统开启减少动态效果时即时切换。其他页面可按需复用。
- 创建会议弹窗的时长沿用四段单选条，选中底板随选择平移，文字保持原位，省去勾号。减少动态效果时立即切换。
- 会议路由的列表筛选与创建表单复用共享 `DatePicker`，桌面使用 Popover，手机使用 Sheet。点选日期即写回并收起，列表筛选可清除；支持键盘跨月选日与业务日期标记。创建表单的「会议日期」与「开始时间」默认并列，视口宽度 ≤ 440px 时上下排列，时长另起一行。改期时保留时刻，调整时刻时保留日期，提交创建时一起生效。
- 日历底部操作靠右，「今天」靠近右下角。开始时间沿用可直接键入的小时、分钟字段；桌面点时钟展开两列时分，使用暖白浮层与站内选中色，手机沿用系统时间面板。
- Trash 的危险操作保持独立 confirmation。
- Active Meeting Room 可继续保持独立沉浸式 UI，不强制套 Workspace chrome。

建议 commits：

`refactor(meetings): align collaboration surfaces`

`style(ui): polish secondary workspace pages`

---

### Phase 9 — 系统级 Polish 与收口

检查：

- Logo / favicon / browser theme-color。
- icon geometry。
- typography / spacing / radius。
- hover / selected / pressed / focus。
- loading / skeleton / error / empty state。
- iOS / Android safe area 与 software keyboard。
- Desktop 1280 / 1440 / 1920。
- Mobile 常见窄屏与大屏。
- Browser zoom 125% / 150%。
- reduced-motion。
- bundle warning 与必要的 route/component code splitting 单独评估，不和视觉改动混在一起。

建议 commit：

`style(ui): complete nubbi visual polish`

## 6. Review 与验收矩阵

每个阶段都执行：

```text
Pre-write static review
→ 写入 / commit
→ lint
→ production build
→ Preview deploy
→ public health check
→ 当前阶段目标平台的实际视觉验收
```

### Static Review

- Business semantics 是否被意外修改。
- Desktop / Mobile interaction model 是否正确。
- Icon geometry：hit box / layout box / SVG size / baseline。
- 文字溢出与中文排版。
- focus / keyboard / IME。
- destructive flow。
- safe area / software keyboard。
- 是否新增 raw palette / parallel component system。

### Visual Acceptance

最低验收路径：

| 场景 | Desktop | Mobile |
|---|---|---|
| Auth | Login / Register / Reset | Login / Register / Reset |
| Shell | Sidebar / Account | Bottom Nav / More Sheet |
| Home | Greeting / actions / recent notes / meetings | Home / create flow |
| Notes | Library / Detail | Recent / Directory / Search / Detail |
| Files | List / DnD / preview | List / Sheet / selection |
| Meetings | Recent / Manage | Secondary page / create |
| Trash | Restore / delete | Restore / delete |

## 7. Commit 与回滚策略

- 每个 Phase 至少一个独立 commit；大 Phase 拆成 2–3 个语义清晰的 commit。
- 不把 Token、Auth、Shell、Home 混在一个大 commit。
- UI review fix 使用独立 `style(review): ...` / `fix(ui): ...` commit，保留审查轨迹。
- Preview 任一阶段出现严重回归，可直接回到上一阶段最后一个 green commit。
- 合并到 `dev/out` 前，由用户完成当前阶段目标平台的实际验收。

## 8. 实施顺序

严格顺序：

```text
Phase 0 Brand
→ Phase 1 Tokens
→ Phase 2 Primitives
→ Phase 3 Auth
→ Phase 4 Shell
→ Phase 5 Home
→ Phase 6 Notes
→ Phase 7 Files
→ Phase 8 Secondary
→ Phase 9 Polish
```

其中 Phase 0–4 决定全站基调，禁止跳过直接逐页美化。

## 9. 后续扩展保留位

以下能力只保留产品与视觉扩展空间，不进入本轮实现：

- AI 对话 / Assistant workspace
- 扩展便签 / Sticky Notes
- 更强的统一搜索
- AI 陪伴反馈与动态状态

未来加入时应复用当前品牌标识和 Design Token，不重新建立一套视觉体系。

### 9.1 全局 Toast 定稿（2026-11-04）

- 按 `message-preview.html` 已确认方向落地：顶部居中、按内容收紧的普通消息、18px 无背景线性图标、淡语义底色、细边框、10px 圆角与轻阴影。正文使用中性色与 13px / 22px 排版。
- 长文案自然换行，最大宽度 384px；带描述的通知使用 360px 宽度。窄屏受左右安全区约束，不横向溢出。
- 错误、带描述、带操作和持续通知保留 44px 关闭热区；普通短暂消息省略关闭键。状态图标不加底色方块，不使用基线位移修正。
- 沿用唯一 Base UI 管理器、默认 4 秒、加载默认持续、稳定标识更新、去重、最多 3 条、悬停 / 焦点 / 窗口失焦暂停、向上滑动关闭与辅助技术播报。动效尊重 reduced-motion。
- 认证恢复动作已移入认证卡片：连接状态行提供轻量文字重试，退出未完成使用统一恢复视图；Toast 不再承担会话确认或退出重试。预览自动关闭进度线暂不进入产品：当前公共原语不暴露剩余时间，避免另起计时器产生误导。
- 样式集中在 `styles/primitives.css`，阴影 Token 在 `theme.css`；保留现有通知 API 和业务调用，不新增依赖或并行系统。

## 10. 已知遗留与待办（本轮不修）

下列项已在 2026-09-21 AntD 全量迁移的静态 review 中确认，属于有意延后而不是漏项。动手改到相关组件时，先回来更新本节，再改代码。

| # | 遗留 | 现状与影响 | 处理建议 | 归属文档 |
|---|---|---|---|---|
| 1 | 浮层层级坐标不连续 | 2026-12-19 M0 阶段统一收敛到 `theme.css` 语义化 `--z-*` 层级阶梯，Sheet 与 Dialog/Confirm/Popover/Tooltip/Toast 处于同一连续坐标体系 | 已纳入第 11 节 M0 实施 | 本节 + `theme.css` |
| 2 | 移动端触控目标不满 44px | 2026-12-19 M0 阶段将 Sheet 关闭键及移动端主要交互按钮统一补齐为 `size-11`（44px） | 已纳入第 11 节 M0 实施 | 本节 §6 Static Review |
| 3 | `toast as message` 过渡命名 | 10 个文件仍以 `message` 别名调用 toast，其中 4 处使用 `message.add({...})` 形状 | 迁移收尾时统一改名为 `toast` | `antd-removal-plan.md` 共享接口 |
| 4 | Popover `onClickOutside` 语义过宽 | Escape、触发按钮收起、点击外部都会触发 `onClickOutside`，调用端无法区分 | 确有需要时再拆分关闭原因 | `antd-removal-plan.md` 共享接口 |
| 5 | OAuth 弹窗超时强关窗口 | 3 分钟超时会 `close()` 弹窗，用户正在 GitHub 输入凭据时会被打断（有 toast 说明） | 评估改为只提示超时、不关窗 | `docs/auth/PRD.md` |
| 6 | Tabs 函数式 className 被丢弃 | `tabs.tsx` 仅在 `className` 为字符串时透传，函数形式静默失效 | 需要时支持函数形式 | `antd-removal-plan.md` 共享接口 |
| 7 | Divider / Image 已收拢（2026-10-19） | Image 原样迁至 `components/ui/image.tsx`；无调用的 Divider、重复 Card 及旧 UI 转导出已清理 | 调用端直接引用 `components/ui`，不保留旧路径壳；目录边界见基础设施目录整理方案 | `.agent/skills/style.md`、`docs/infrastructure/client-directory-plan.md` |

## 11. 手机端适配与可复用多设备编辑器方案（2026-12-19）

本轮聚焦手机端（`< 768px`）全链路体验打磨，平板端（`768px–1023px`）延后处理。所有改动遵循「Shared Controller + Desktop/Mobile Presenter」分层与 `.agent/skills/client-component-architecture/SKILL.md` 组件包封装规范，保持桌面端零回归。

### 11.1 分阶段落地口径

- **Phase M0 — 底座与共享移动壳**
  - 在 `client/src/theme.css` 的 `:root` 统一层级，从低到高依次为 `--z-header` 20、`--z-mobile-nav` 30、`--z-mobile-batch` 40、`--z-dialog` 1000、`--z-sheet` 1050、`--z-confirm` 1100、`--z-popover` 1200、`--z-tooltip` 1300、`--z-toast` 1400。遮罩使用基准值，内容层在其上加 1。菜单和下拉选择共用 Popover 层级。
  - `Modal` 和 `SheetContent` 可通过 `zIndexBase?: number` 同时调整遮罩和内容层。未指定时各自使用对应的层级，保证普通对话框内打开的 Sheet 可见，确认框仍在 Sheet 上方。手机 Sheet 顶部圆角 16px，保留拖拽条、下滑、点遮罩和读屏及键盘关闭入口。含 2–3 项的轻量新建或选择抽屉默认省略右上角「×」及其标题留白。「更多」等多分组抽屉保留 44px 关闭热区，内置 28px 浅灰圆底和 16px 图标。
  - 启用 `viewport-fit=cover`，手机端 `Header` 在原高度上增加顶部安全区。只有一级底栏实际可见时，`UserLayout` 才为内容预留 82px 和底部安全区。搜索结果自行避让底部安全区，批量栏贴底并为自身内容及安全区保留滚动空间。手机端共享 `Input` 和 `Textarea` 字号至少 16px，防止 iOS Safari 聚焦自动放大。
  - `client/src/components/layout/mobile/` 集中维护 `MobileNavigation`、`MobileMoreSheet`、`MobileSecondaryHeader` 和列表组件。页头按钮统一使用 `MobileHeaderActionButton`，搜索与选择分别使用 `MobileSearchHeader` 和 `MobileSelectionHeader`，全选操作由页面按需提供。`MobileBatchActionBar` 承载实际业务动作，`MobileListState` 统一骨架、重试与空态。
  - 笔记库与文件库使用 `useMobileListMode` 管理互斥的浏览、搜索与选择模式。长按触发选择后，抬手不再点击重排后的列表行。选空后直接显示进入选择前的列表，保留搜索上下文。模式同步 `mobileBottomNavHiddenAtom`，卸载时恢复底栏，不在渲染期间写入状态。回收站本阶段只复用现有页面能接入的共享组件。
- **Phase M1 — 移动端外观一致与导航 Clarity 化**
  - 解除 `store/atom/appearance.ts` 对移动端强锁浅色的限制：手机端同步生效用户选择的明暗模式（浅色 / 深色 / 跟随系统）与四套内置预设（澄明 / 柔白 / 墨绿 / 暖纸）；自定义配色色组与取色面板仍仅限桌面端生效。
  - 「更多」从上到下分为账户卡、工作区（会议、回收站）、偏好与账户（外观、更换头像、密钥管理）、独立账户安全组（退出登录、注销账号）。仅「注销账号」用危险色，保留原确认和验证流程。「外观」默认只显示一行，展示当前预设和模式，展开后可即时切换三种模式与四套预设（`2×2` 网格），保留临时生效提示。关闭抽屉后重新收起。
  - 固定底栏「首页 / 笔记 / 文件 / 更多」采用一体式悬浮纯晶磨砂岛（`56px` 高全圆角浮岛，距底 `12px + 安全区`，左右留白 `14px`，底部辅以轻渐隐遮幕；亮白高光折射边 + `backdrop-filter` 液态磨砂，浅色/暖纸/深色由 `theme.css` 的 `--mobile-dock-*` 统一控色）。内部配备弹簧平滑滑动的纯白浮起晶滑块（遵循 `prefers-reduced-motion`）；选中图标采用 `lucide-react` 与「澄光极光章」同源的蓝→青→绿渐变描边及轻量微填，配一级主文字色；「更多」采用 `LayoutGrid` 四宫格平衡四项图标光学重量。未选中项用辅助文字色。保留当前页语义、更多面板展开状态、重复点按回顶和主蓝上传任务角标。
  - 手机列表和抽屉项共用 32px Clarity 中性图标槽（`bg-surface-subtle`、`border-border-row`、`text-text-muted`），目录树改用单色图标。保留品牌章、主操作和选中指示的强调色，以及真实进行中、危险等状态色。页头按钮保留 44px 热区，首页「＋」内嵌 32px 浅灰底，笔记、文件和会议的创建按钮内嵌 32px 主蓝底。
- **Phase M2 — Auth 与 Home 工作台**
  - Auth 手机端精修小屏（含 375×667）与软键盘弹起时的表单滚动及主按钮可达性，保留「澄光极光章」与 `NUBBI` 字标。
  - `MobileHome` 顶栏接入固定品牌资产 `NubbiBrand`（澄光极光章 + `NUBBI`）、笔记搜索和「新建」Sheet。面板仅提供「新建笔记 / 创建会议」。问候下方并排提供「新建笔记」「创建会议」「上传文件」。最近文件区展示最多四条文件，底栏复用全局上传队列并显示真实存储用量。
  - 最近笔记左侧显示中性笔记图标，右侧显示 20px 圆形作者头像，常规笔记将状态位置留给正文摘录。进行中的会议显示绿色状态点、「进行中」和主蓝「进入」提示，整行共用一个入会链接。
- **Phase M3 — 笔记库 / 回收站 / 文件库 / 预览与笔记详情页**
  - 将 `MobileNoteLibrary` 收敛为 `views/NoteLibrary/components/MobileNoteLibrary/` 标准组件包，与 `MobileFileManager` 共同复用共享移动列表壳；选择模式顶栏补齐「全选 / 取消全选」；`MobileNoteFilterSheet` 改为真正的「暂存草稿 → 点击应用生效」（与文件筛选一致，避免点选期间列表反复抖动重排）。
  - 回收站（`StandaloneTrash`）在手机端提供专属 Mobile Presenter：遵循统一 Mobile 语汇（搜索模式、筛选 Sheet、行操作 Sheet、长按选择模式与批量恢复/永久删除，危险操作保留独立确认），消除桌面表格硬挤与旧 `max-md:bg-background` 残留。
  - `UploadListWrapper` 移动端改由共享 `Sheet` 承载（带遮罩、拖拽关闭、44px 关闭热区、统一层级）。
  - `FilePreviewModal` 移动端升级为全屏沉浸式预览视图（顶栏返回+文件名+页码+下载，最大化内容可视面积，翻页触控热区 ≥ 44px 且不遮挡画面中心）。
  - `NoteEditor` 移动端：返回键优先回跳来源路径（如从首页或搜索进入，保留 `mobileReturnTo`，无来源再回退 `routes.noteLib`）；`HeadingToc` 移动端收进顶栏按钮 + Bottom Sheet 呈现，不再浮在正文右上角遮挡标题/文字；`MobileNoteDetailSheet` 补齐查看/更换/移除封面、管理标签、切换状态、移入回收站（带确认）等完整笔记属性操作。
- **Phase M4 — 主力富文本编辑器多设备打磨与原地解耦**
  - 在 `client/src/components/editor/TiptapEditor/` 原地彻底解耦，使其成为可独立复用的主力编辑器组件：
    - 上传、通知和模式通过 `onUploadImage`、`onNotify`、`interactionMode` 注入，`editable` 默认开启。两处宿主复用同一适配，未注入上传时仅使用链接。编辑器有独立的 `--editor-*` 默认值，保留主题、明暗和配色预设继承。
    - 内置 `interactionMode?: "auto" | "desktop" | "touch"` 与 `EditorModeContext`：自动模式综合 `(pointer: coarse)`、`(hover: none)` 与视口宽度动态响应，支持桌面与触控实时切换而不销毁编辑器实例、不丢失光标与撤销历史。已打开的新建草稿由工作区持有，跨断点时保留弹窗外壳，避免入口随布局卸载时中断编辑。
    - 手机端默认直接可编辑（滑动浏览不误弹键盘，点击正文进入输入）；标题输入框按软键盘 Enter/换行时自动聚焦正文起始位置。
    - `touch` 模式卸载桌面 `BlockDragHandle`、`bindBlockMarquee` 与 `FormatBubbleMenu`。聚焦时 `TouchFormatToolbar` 依据 `visualViewport` 吸附在软键盘上方，位于正文上方和弹层下方。首屏从撤销、重做和 `/` 开始，横滑可选标题、行内格式、常用块、拖动与上下移动，右侧固定收起键盘。表格内可切换行列工具。按钮热区 44px，按下时保护编辑焦点。详见[多设备正文编辑](../note/PRD.md#多设备正文编辑phase-m4)。
    - **触摸块拖动排序（Touch Block Reorder）** 通过长按正文块或工具栏预选后按住拖动。等待 320ms 期间超过 8px 即让位给原生滚动，激活后才锁定滑动。保留原位、跟手预览、蓝线落点与上下 64px 边缘变速滚动。取消时还原，释放后用一次 ProseMirror 事务重排，单步撤销。
    - 斜杠命令 `SuggestionPopover` 改用 `window.visualViewport` 计算键盘上方可用空间，避免被软键盘遮挡，外部关闭统一使用 `pointerdown`。
    - `CodeBlockComponent` 移动端工具栏操作热区补齐至 44px 并优化横向代码滚动体验。
- **Phase M5 — 会议管理与会议室移动端收口**
  - 恢复手机端 `MeetingCard` 的「进行中」状态标识，优化 `MeetingManager` 手机端议程卡片间距、日期筛选栏与操作 Sheet 触控热区。
  - 将 `MobileMeetingLobby` 视觉对齐 Clarity 色彩、圆角与层级规范。
  - 核查 `MeetingSession` 手机端顶部信息栏、底部控制栏安全区（`env(safe-area-inset-bottom)`）、44px 热区、以及成员/聊天 Bottom Sheet 避让，确保音视频控制与侧面板交互顺畅。
