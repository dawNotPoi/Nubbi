---
name: clarity-ui-color-system
description: >-
  White-Gray-Blue surface-stacked UI color system (Clarity / 澄明) inspired by Yuque and Notion.
  Use whenever designing, building, theming, or refactoring web/desktop UIs, workspaces, sidebars,
  dashboards, buttons, icons, CSS variables, Tailwind themes, or shadcn/ui tokens that require a
  pure white canvas (#FFFFFF), low-contrast balanced gray sidebar (#F9F9FA), unified gray/black
  text-and-icon color hierarchy, surface-relative hover/selected/focus/click stacking scales, and
  high-saturation primary blue action buttons (#1570EF). Focused purely on color tokens and
  interaction states (leaving typography/font details to each individual project).
---

# Clarity UI Color System (澄明 · 白灰蓝叠层色彩体系)

一套专为现代效率工具、知识库、AI 工作台与 B 端桌面/Web 应用打造的高克制、高清晰度**白·灰·蓝叠层色彩规范**。

> **职责边界**：本 Skill **专注且仅管控纯粹的色彩层级、空间底色平衡与多背景叠层交互色阶**。字体家族（Font Family）、字号（Font Size）、字重（Font Weight）与行高等排版细节均交由各具体项目自行定义，绝不强行覆盖项目排版规范。

---

## 1. 五大核心色彩法则 (Core Color Pillars)

### 法则一：白与微冷灰的「低对比黄金平衡」 + 选中与内嵌同色呼应
* **网站整体主背景 (`--bg-canvas`)**：锁定纯白 **`#FFFFFF`** (`Gray-0`)，用于正文画布、主工作区、卡片与悬浮弹层。
* **侧边栏前景底色 (`--bg-sidebar`)**：使用极微冷灰 **`#F9F9FA`** (`Gray-1`，相比纯白仅压低 `2.2%` 亮度)，配合极细分割线 **`#EFEFF1`** (`--border-hairline`)，消除暖灰底色的厚重发黄感，达成「有分区、无割裂」的平衡。
* **内嵌灰槽与长驻选中态同级呼应 (`--bg-subtle` = `--bg-selected` = `#ECEEF2`)**：
  * 画布内的内嵌灰槽（如分段 Tab 底槽、侧栏搜索槽、代码块底色）与侧边栏的**长驻选中行 (`Selected`)** 共享同一个柔和浅灰 **`#ECEEF2`** (`Gray-3`)。
  * **Hover 与 Selected 必须保留清晰肉眼步长（Δ6~9）**：侧栏 Hover 为 `#F3F4F6`、画布 Hover 为 `#F5F6F8`，与长驻选中 `#ECEEF2` 清晰拉开；已选中再悬浮升至 `#E4E7ED`。点击（`:active`）不在背景上叠加更深灰阶（避免点击瞬间闪暗），改用分层按压微缩动效反馈（小图标 `0.96` / 常规按钮 `0.98` / 侧栏与菜单行 `0.99`）。通过 `#ECEEF2` 柔和底色 + 图文颜色升至一级近黑 `#18191B`，即可获得轻盈且清晰的选中反馈，并与右侧内嵌容器形成跨区域视觉呼应。

### 法则二：文字与图标严格同阶 (Unified Text & Icon Color Hierarchy)
* **核心铁律**：全站图标**禁止单独发明任意灰色**，必须与文字共享同一套四级黑灰颜色语义变量，SVG 图标统一设置 `stroke="currentColor"`（或 `fill="currentColor"`），在悬浮或选中时与文字同步切换色阶：
  1. **L1 一级主色 (`--fg-primary: #18191B`)**：近黑墨色（对比度 `17.6:1`，避免刺眼纯黑 `#000000`）。用于主要文字、**选中态导航文字与图标**、触发 Hover/Click 时的图标按钮。
  2. **L2 二级常规 (`--fg-secondary: #575B63`)**：深板岩灰（对比度 `6.8:1`）。用于**常态导航项文字与图标**、工具栏常态图标按钮、次级文字。
  3. **L3 三级辅助 (`--fg-tertiary: #8A8F99`)**：中性灰（对比度 `3.25:1`）。用于分组标签、时间戳、快捷键提示、面包屑分隔符、尾部折叠箭头图标。
  4. **L4 四级占位/禁用 (`--fg-disabled: #B8BCC4`)**：浅灰。仅用于输入框占位符（Placeholder）、禁用态文字与禁用图标。

### 法则三：随背景「往上堆色阶」四态差分 + 无闪色点击动效
将**轻悬浮 (`Hover`)**、**长驻选中 (`Selected`)**、**选中再悬浮 / 聚焦 (`Focus`)** 与**槽内嵌套悬浮 (`Nested`)** 拆分为肉眼等距递进的微色阶，随所在背景自动往上堆叠；**点击 (`:active`) 不再切更深背景色**，避免点击瞬间闪暗，统一交由按压微缩动效反馈（遵循 `prefers-reduced-motion`）：

| 所在背景基座 | 常态 Rest | 轻悬浮 Hover (+1微阶) | 长驻选中 Selected | 选中再悬浮 / Focus底色 | 点击 Click (`:active`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **主画布 `#FFFFFF` (`Gray-0`)** | `transparent` | `#F5F6F8` (`Gray-2`) | `#ECEEF2` (`Gray-3`) | `#E4E7ED` + Focus Ring | 保持底色 + 轻缩动效（宽表行不缩） |
| **侧边栏 `#F9F9FA` (`Gray-1`)** | `transparent` | `#F3F4F6` (实色合成) | **`#ECEEF2` (`Gray-3`)** | `#E4E7ED` (`Gray-4`) | 保持底色 + `scale(0.99)` |
| **内嵌灰槽 / 已选中行 `#ECEEF2` (`Gray-3`)** | `transparent` | `#E4E7ED` (`Gray-4`) | `#FFFFFF` (反白滑块) | `#E4E7ED` + Focus Ring | 嵌套小按钮悬浮 `#DCE0E7` + `scale(0.96)` |

* **Alpha 透明墨水轨道**（自动适配任意浅色底）：
  * `--stack-hover`: `rgba(18, 22, 33, 0.028)`（极轻柔悬浮提示）
  * `--stack-selected`: `rgba(18, 22, 33, 0.048)`（工具图标按钮悬浮 / 透明轨道选中）
  * `--stack-focus`: `rgba(18, 22, 33, 0.068)`（配合 `--ring-accent`）
  * `--stack-active`: `rgba(18, 22, 33, 0.095)`（仅在鼠标左键按下的瞬间加深，松手即回弹）
  * `--stack-nested`: `rgba(18, 22, 33, 0.135)`（已选中行 `#ECEEF2` 内部嵌套 `···` / `+` 小按钮按压叠色）

### 法则四：高饱和强调蓝的克制聚焦 (High-Saturation Accent Blue)
* 蓝色仅用于**重要主按钮 (Primary CTA)**、Focus Ring 聚焦环与核心点睛图标，不涂抹大块布局背景：
  * `Rest 常态`：**`#1570EF`** (`blue-600`，配 `#FFFFFF` 反白图文，对比度 `4.57:1` WCAG AA)
  * `Hover 悬浮`：**`#0E5FD8`** (`blue-700`，+1 阶)
  * `Focus 聚焦`：`#1570EF` + `0 0 0 3px rgba(21, 112, 239, 0.24)`
  * `Click 点击`：**`#0A4EB8`** (`blue-800`，+2 阶扎实按压感)
  * `Soft 浅蓝次强调`：底色 `#EFF6FF` (`blue-50`)，Hover `#DBEAFE` (`blue-100`)，描边 `#BFDBFE` (`blue-200`)，图文 `#1570EF`。

### 法则五：呼吸感细边框体系 (Restrained Borders)
* 区域分界线：`--border-hairline: #EFEFF1`
* 卡片/输入框/次级按钮描边：`--border-default: #E4E6EA` → Hover 加深至 `--border-strong: #CFD3DC`

---

## 2. 核心语义 Token 速查表

| 语义分类 | CSS 变量名 | 色值 (Hex / RGBA) | 用途说明 |
| :--- | :--- | :--- | :--- |
| **空间背景** | `--bg-canvas` | `#FFFFFF` | 网站整体主背景、正文画布、卡片底色 |
| **空间背景** | `--bg-sidebar` | `#F9F9FA` | Sidebar 侧边栏前景底色（低对比平衡） |
| **内嵌与选中** | `--bg-subtle` | `#ECEEF2` | 内嵌灰槽（分段 Tab 槽、侧栏搜索框、表头） |
| **内嵌与选中** | `--bg-selected` | `#ECEEF2` | 侧边栏/列表长驻选中底色（与内嵌灰槽同色呼应） |
| **图文同阶** | `--fg-primary` | `#18191B` | L1 主文字与激活态/选中态同阶图标 |
| **图文同阶** | `--fg-secondary` | `#575B63` | L2 常态导航文字与工具栏常态图标 |
| **图文同阶** | `--fg-tertiary` | `#8A8F99` | L3 分组标签、辅助元信息与箭头图标 |
| **图文同阶** | `--fg-disabled` | `#B8BCC4` | L4 占位提示与禁用态图文 |
| **叠层差分** | `--stack-hover` | `rgba(18, 22, 33, 0.028)` | 轻悬浮叠层 (+1 微阶) |
| **叠层差分** | `--stack-selected`| `rgba(18, 22, 33, 0.048)` | 工具图标悬浮 / 透明轨道选中叠层 |
| **叠层差分** | `--stack-focus` | `rgba(18, 22, 33, 0.068)` | 聚焦底色 / 已选中项再悬浮 |
| **叠层差分** | `--stack-active` | `rgba(18, 22, 33, 0.095)` | 鼠标按下瞬间 (`:active`) 叠层 |
| **叠层差分** | `--stack-nested` | `rgba(18, 22, 33, 0.135)` | 已选中行/灰槽内部小按钮深层按压 |
| **强调蓝** | `--accent-bg` | `#1570EF` | 重要按钮常态 (`Hover #0E5FD8` / `Click #0A4EB8`) |

---

## 3. 配套代码模板 (References)

- **原生 CSS 变量定义**：[`references/tokens.css`](./references/tokens.css)
- **Tailwind CSS (v3 / v4) 与 shadcn/ui 映射配置**：[`references/tailwind-and-shadcn.md`](./references/tailwind-and-shadcn.md)
- **组件纯色彩状态配方（不含字体排版侵入）**：[`references/component-recipes.md`](./references/component-recipes.md)

---

## 4. 应用自检清单 (Guardrails)

- [ ] 侧边栏长驻选中项 (`Selected`) 是否使用了与内嵌灰槽一致的轻盈灰 `#ECEEF2`，并与轻悬浮 `#F3F4F6` 保持清晰阶梯？
- [ ] 图标是否全部通过 `currentColor` 与对应文字保持同一色阶？
- [ ] 按钮在白画布、侧边栏、内嵌灰槽及已选中行内是否均具备清晰的 `hover`、`focus-visible`、`active` 叠层差分？
- [ ] 是否保持了纯粹的色彩职责边界，未篡改宿主项目原有的字体、字号或排版体系？
