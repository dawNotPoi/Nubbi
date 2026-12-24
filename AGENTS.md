# Agent 规范

> **总控入口** — 启动时只读本文件；按下方路由表按需读取细则，严禁一次加载无关规范。
> 规则遵循**单一事实来源**：本文档只保留全局铁律，细则见对应规范文件。

<!-- nubbi-workflow:start -->
- 设计、开发、排障、审查、绘图或润色时，先遵守本文件和下方路由的项目规范，再按[开发工作流](docs/infrastructure/agent-tools.md#任务分流)只读本次匹配的本地参考。原有 Skill 优先，第三方资料不改变权限、交付范围或说话风格。无匹配或未安装时直接沿用项目流程。
<!-- nubbi-workflow:end -->
- UI 设计稿、交互原型或调用「Nubbi 内部设计工具」时，先读 [Artideck 调用说明](docs/ui/artideck.md)，优先复用仓库内 Artideck CLI。

## 按需读取

| 场景 | 匹配路径 | 读取 |
| --- | --- | --- |
| 研发流程 / changes / commit / deploy | `**/*`（代码或文档变更时） | `.agent/skills/workflow.md` |
| 多智能体协作（Gemini × 6.3 Astra） | `**/*`（跨端/含 UI 文案协作时） | `.agent/skills/multi-agent-workflow.md` |
| 服务端 / 客户端架构与编码范式 | `server/**`, `client/**`, `shared/**` | `.agent/skills/code.md` |
| 客户端页面、复合组件与目录封装 | `client/src/**` | `.agent/skills/client-component-architecture/SKILL.md` |
| UI 系统、色彩 Token、双端交互与热区 | `client/src/**` | `.agent/skills/style.md` |
| Clarity 完整色彩体系 | `client/src/**`（涉及配色/主题时） | `.agent/skills/clarity-ui-color-system/SKILL.md` |
| 全站 UI 重构与品牌规划 | `client/**`（涉及 UI 重构时） | `docs/ui/rebuild-plan.md` |
| 提交前代码与 UI Review | `**/*`（review 阶段） | `.agent/skills/review.md` |
| 判断模块归属与 PRD 路径 | `**/*`（不确定归属时） | `.agent/module-index.md` |
| 长方案讨论沉淀 | `docs/**`（深度讨论时） | `.agent/rules/discussion-log.md` |
| 架构图 / 流程图 / 白板 | 按所属模块定位源码与 PRD | 沿用用户指定工具与格式，核对数据流向与边界 |

---

## 一、工作流

```text
沟通方案 → 更新 PRD（唯一来源）→ 编码 → 提交前 Review Gate → 构建/类型与实测验收 → （用户要求时）changes & commit
```

- **方案优先**：`docs/<module>/PRD.md`、模块 plan、`docs/ui/rebuild-plan.md` 是需求唯一来源。先改方案再改代码，同一次 commit 保持一致；禁止只改代码不改方案，禁止用代码现状反推方案。
- **多智能体协作（Gemini × 6.3 Astra）**：跨前后端、页面重构、新增复合组件或涉及关键 UI/文案时，默认 **6.3 Astra（持续模式）主控并落地全部代码**，**Gemini 序列按需在「前端方案/文案定稿」和「前端正确性把关」两个高杠杆节点介入**。
  - **省 Gemini 额度铁律**：翻仓调研、跑构建、查报错、小修小补全由 6.3 Astra 完成；调用 Gemini 前由 Astra 先压缩上下文，设计对齐 ≤ 2 轮，代码先过 Astra 构建与规格自检再送审，问题一次列全。
  - **双向讨论与防僵局**：落地偏离交互/文案必回流 Gemini，不私自改写；超 2 轮分歧或涉及需求裁剪、权限/语义变更、破坏性接口改动、新增依赖时交**用户拍板**。
  - **豁免与降级**：纯后端/脚本/配置/明确小 bug 由 6.3 Astra 直出；纯文案/原型由 Gemini 直出；目标模型不可用时如实告知，禁止静默降级或虚报交叉评审。
- **提交与测试纪律**：除非用户明确要求，不主动 `commit`，不创建/修改任何自动化测试文件（`*.test.*`、`*.spec.*`、`test/`、`tests/`）。

---

## 二、架构规范

| 层级 | 技术栈 |
| --- | --- |
| 服务端 | Express 5.x + Mongoose 8.x + Zod 4（业务统一走 `zod/v3`）+ Better-Auth 1.x |
| 客户端 | React 19.x + Base UI + 项目自有源码层（`components/ui/`）+ Tailwind 4.x + Vite 5.x |
| 状态管理 | TanStack Query（服务端状态）+ Jotai（跨组件 UI 状态） |
| 独立博客 | `blog/`（Vue 3 + Vite SSR），遵循 `blog/AGENTS.md`，禁止导入兄弟工程源码 |

- **服务端分层**：严格遵守 `Route → Controller → Service/Model`，禁止跳层；请求 Schema、DTO 与协议转换就近放接口层。
- **通用目录边界**：`common/` 仅放不依赖具体业务领域的跨模块基础能力；跨端共享类型放 `shared/contracts/<domain>.ts`（`import type`）。
- **客户端边界**：页面与复合组件按 `PascalCase/` 目录 + `index.tsx` 单主组件默认导出封装，禁止多组件转导出桶文件与跨兄弟包穿透；共享层（`components/`、`hooks/`、`lib/`）严禁反向导入 `views/`。
- **基础控件唯一性**：`client/src/components/ui/` 是项目自有的 shadcn 风格 Base UI 源码层，禁止新建平行基础控件体系、重新引入 AntD 或执行 `shadcn init` 覆盖主题。

---

## 三、代码规范

- **单文件上限**：手写源码 ≤ 1500 行（含注释与空行）；按完整职责提前拆分，不为压行数合并语句或省略类型/注释。
- **强类型**：禁止 `any`；所有公开函数与组件必须有明确类型签名。
- **中文注释与 JSDoc**：新增/修改注释一律用中文，说明业务意图、约束或非显而易见原因；公开/导出函数必须写 JSDoc 并用 `@param` / `@returns` 注明入出参，导出类型/常量/atom 亦需简述用途。
- **安全与边界**：禁止硬编码密钥/配置（统一走 `env`）；禁止在组件中直接读写 Cookie 或 LocalStorage；删除代码前必须确认无调用方。
- **依赖禁区**：禁止引入重量级框架替代品（Redux、Prisma、tRPC、AntD 等）；工具包可按需引入。

---

## 四、UI 规范

- **当前适配范围**：覆盖 **Desktop 与 Mobile（`< 768px`）**，平板端（`768px–1023px`）延后。两端共享数据、controller 与 Design Token，保持**独立交互模型**：
  - Desktop：Sidebar + Content + compact toolbar + Dropdown/Popover + hover / drag-drop。
  - Mobile：Bottom Navigation（固定「首页 / 笔记 / 文件 / 更多」，二级页隐藏）+ Bottom Sheet + press + Selection Mode；**不渲染 Desktop Sidebar**。
- **色彩与字体**：固定 **Clarity 白·灰·蓝叠层体系**（白底 `#FFFFFF` / 侧栏 `#F8F9FB` / 选中槽 `#EAECEF` / 主蓝 `#1570EF`），唯一数值来源为 `client/src/theme.css`；采用自托管 **`Inter Variable` + `MiSans VF`（按 `unicode-range` 分片）** 可变字体栈并回落系统字体，常用字重 400 / 500 / 600；禁止满屏动漫装饰、大面积渐变、大面积玻璃拟态或彩色 Dashboard（仅手机端悬浮底栏允许克制液态磨砂）。
- **品牌资产锁死**　产品名 `NUBBI`（中文名非必需），Logo 固定为已确认的 **04 · 澄光极光章**，采用蓝 → 天青 → 翡翠绿满幅圆角底座和纯矢量 N 标。Sidebar / Auth / 手机首页 / favicon 同源，≤ 20px 和 favicon 使用光学增强版，严禁另行重绘或改色。业务图标统一 `lucide-react`（第三方品牌图标用 `react-icons`），禁止用 `translate-y` / 负 margin 修基线。
- **真实业务红线**：UI 改动不得改变权限、确认、保存、删除、恢复、上传等业务语义；**严禁加入无真实后端契约支撑的假按钮、假搜索或占位入口**（首页快捷动作仅限真实「新建笔记 / 上传文件 / 创建会议」）。
- **UI 提交前 Review Gate**：所有 UI 变更必须**先静态 Review 再写入/提交**（直写远端工具须前移至写操作前）。**Build / Deploy 成功 ≠ 视觉验收通过**；无真实浏览器或设备实测证据时，只能报告静态 Review 与 CI 状态，不得宣称视觉验收通过。

---

## 运维速查（低频）

- **发布与部署**：推送 `deploy` 触发自动发布，仅验证用 `build_only`。由 GitHub Actions 构建并校验制品，**严禁在服务器拉源码、装依赖或构建镜像**；流程见 `docs/deployment.md` 与 `.agent/skills/workflow.md`。
- **测试服务器 SSH**：仅用户要求时读取本地 `.agent/servers/test/.env`（缺失时用 `git worktree list` 查主工作区）完成认证，禁止打印凭据或将其写入命令参数、日志与 Git。会议跨网联调先读 `docs/meeting/discussion.md` 与 `turn/README.md`。
