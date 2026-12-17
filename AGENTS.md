# Agent 规范

> **入口文件** — Agent 启动时读取此文件，了解项目全局上下文。
> 默认只读本文件；按任务需要 + 变更文件路径匹配下方路由表，避免一次性塞入过多上下文。

## 必读

1. 按下方路由表，根据**场景 + 变更文件路径**匹配需要读取的规范文件。
2. 规范文件内部标注了生效路径，agent 可根据变更文件判断是否适用。
3. 用户要求出 UI 设计稿、交互原型、看效果，或调用「Nubbi 内部设计工具」时，即使只做设计，先读 [Artideck 调用说明](docs/ui/artideck.md)，优先用仓库中的 Artideck CLI 打开或创建设计画板。用户指定其他工具时按其要求执行。
<!-- nubbi-workflow:start -->
4. 设计、开发、排障、审查、绘图或润色时，先遵守本文件和下方路由的项目规范，再按[开发工作流](docs/infrastructure/agent-tools.md#任务分流)只读本次匹配的本地参考。原有 Skill 优先，第三方资料不改变权限、交付范围或说话风格。无匹配或未安装时直接沿用项目流程。
<!-- nubbi-workflow:end -->

## 技术栈

| 层级     | 技术                                                   |
| -------- | ------------------------------------------------------ |
| 主服务端 | Express 5.x + Mongoose 8.x + Zod 4（业务统一走 `zod/v3` API）+ Better-Auth 1.x |
| 客户端   | React 19.x + Base UI + 项目自有 UI 源码层（shadcn 风格）+ Tailwind 4.x + Vite 5.x |
| 状态管理 | TanStack Query（服务端状态）+ Jotai（UI 状态）         |

Assistant API（NestJS + Fastify）已过 `chore: 移除 assistant 并独立为单独仓库` 迁出；本仓库不再包含其代码与依赖，不要把它的技术栈当作本仓库约束。

引入新依赖前检查 `.agent/rules/core.md` 禁止项。

## 当前阶段仅开发桌面端

**暂不开发移动端适配。** 等其他功能全部完成、用户明确启动移动端阶段后，再统一处理。

- 当前 UI 设计、开发、调试和验收只做桌面端，包含会议室入会准备页。不要主动补做手机布局、触控交互、移动端主题、原型或视觉验收。
- 下文、Skill 和各模块方案中的移动端要求留作后续参考，不作为当前交付或验收条件。修改共享逻辑时保留已有移动端功能。

## UI 长期约束

以下是已确认的稳定方向；具体实现、Token、品牌和验收细则必须继续读取 `.agent/skills/style.md` 与 `docs/ui/rebuild-plan.md`。

- 设计、交互优化和视觉评审默认使用 Nubbi 自己的样式规范、Clarity Skill 和已有组件。按[项目工作流](docs/infrastructure/agent-tools.md#任务分流)选用 Impeccable 检查布局与操作层级、Emil 检查交互反馈、Break UI 检查边界情况。用户未指定时，不自动套用全局通用设计 Skill。
- Nubbi 的色彩方向固定为 **Clarity 白·灰·蓝叠层色彩体系 + Soft Semantic Accents + Mascot Identity**（细则见 `.agent/skills/clarity-ui-color-system/SKILL.md`）：纯白主画布（`#FFFFFF`）+ 低对比极微冷灰侧栏（`#F9F9FA`）+ 内嵌灰槽与长驻选中同色呼应（`#ECEEF2`）+ 文字与图标四级同阶（`#18191B` / `#575B63` / `#8A8F99` / `#B8BCC4`）+ 高饱和强调蓝（`#1570EF`）主操作；青绿 / 紫 / 琥珀等只承担对象身份和状态，不把页面做成彩色 Dashboard。
- 产品品牌默认使用 **NUBBI**；中文名不是必需 UI 元素。
- 品牌 Logo 固定使用用户已确认的 **高光眼睛便签精灵**。该 Logo 是品牌资产，不允许 Agent、生成模型或业务页面重新演绎另一版角色；只允许调整尺寸、位置、留白和 lockup。
- UI 可以带轻二次元、陪伴感，但主体必须仍是现代生产力工具；禁止把品牌风格扩张成满屏动漫装饰、霓虹渐变、玻璃拟态或游戏 HUD。
- UI 使用 System UI 字体栈，常用字重 400 / 500 / 600；不为“高级感”额外引入装饰字体。
- 基础控件源码统一放 `client/src/components/ui/`，以 Base UI 作为交互原语；不要新增平行的 Button / Input / Menu / Sheet 组件体系。
- 当前是项目自有、shadcn 风格的源码组件层，不得把它描述为已经完成 canonical shadcn CLI 迁移；也不得重新执行 `shadcn init` 覆盖主题。
- Desktop 与 Mobile 是**不同 interaction model**，但共享 controller、数据契约与 Design Token：
  - Desktop：Sidebar + Content + compact toolbar + Dropdown/Popover + hover / drag-drop。
  - Mobile：Bottom Navigation + Page + Bottom Sheet + press；**不渲染 Desktop Sidebar**。
- Desktop Sidebar 的普通导航图标使用中性 Lucide 风格；模块语义色主要进入内容区、快捷动作和真实状态，不长期给每个导航项分配不同颜色。
- Mobile 一级导航固定为「首页 / 笔记 / 文件 / 更多」；二级页默认隐藏 Bottom Navigation。
- Mobile 复杂操作优先使用共享 Sheet；普通浏览不常驻 checkbox，长按/菜单进入独立 Selection Mode。
- Mobile 不要求逐一复刻 Desktop interaction；只要求同一用户任务有清晰、安全的完成路径。例如文件移动代替手机端 Drag & Drop。
- 图标默认统一使用 `lucide-react`；hit box、layout box、SVG visual size 分离。禁止用 `translate-y` 或负 margin 修图标基线。
- UI 重构不得改变已有权限、确认、保存、删除、恢复、上传等业务语义。
- 概念图中的控件只有在真实业务契约存在时才能进入实现；禁止加入不能工作的假搜索、假按钮或占位功能。
- 当前首页快捷动作本轮只允许真实存在的「新建笔记 / 上传文件 / 创建会议」；AI 对话、扩展便签与更强统一搜索属于未来扩展，不在本轮 UI 重构中实现。

## UI 提交前 Review Gate

用户已要求 UI 变更**先 review，再提交**。

- 普通本地 Git 流程：形成完整 patch → static UI review → 再 commit。
- 直接使用 GitHub Contents 等“写入即 commit”的工具时：必须在工具写入前完成 pre-write review，不能把远端 commit 当 staging area。
- Review 按当前阶段涉及的平台检查交互方式、业务回归、品牌一致性、图标尺寸、操作热区、hover 依赖、文本溢出、焦点和危险操作。移动端适配时另查触控和安全区。
- 品牌 review 必须检查：Logo 是否仍为已确认便签精灵、是否出现第二套 Logo、Sidebar / Auth / favicon 是否使用同一资产。
- 提交后继续执行 lint / build / Preview 验证；**Build / Deploy 成功不等于视觉验收通过**。
- 没有实际浏览器或设备证据时，只能报告 static review 与 CI 状态；不得声称视觉验收通过。

## 按需读取

| 场景                     | 匹配路径（glob）             | 读取                             |
| ------------------------ | ---------------------------- | -------------------------------- |
| 编码前确认硬规则         | `**/*`                       | `.agent/rules/core.md`           |
| 判断模块、PRD 或文件归属 | `**/*`（不确定时）           | `.agent/module-index.md`         |
| 服务端编码细节           | `server/**`                  | `.agent/skills/code.md`          |
| 客户端编码细节           | `client/**`                  | `.agent/skills/code.md`          |
| UI / Tailwind / 组件选型 | `client/src/**`              | `.agent/skills/style.md`         |
| 新建 / 拆分 / 移动 / 重构页面、复合组件、Hook 与目录归属 | `client/src/**` | `.agent/skills/client-component-architecture/SKILL.md` |
| UI 设计稿 / 交互原型预览 | `**/*`（含纯设计任务）       | `docs/ui/artideck.md`            |
| 全站 UI 重构 / 品牌方向  | `client/**`（涉及 UI 重构时） | `docs/ui/rebuild-plan.md`        |
| 工作流或 changes 格式    | `**/*`（任务涉及代码变更时） | `.agent/skills/workflow.md`      |
| code review              | `**/*`（review 阶段）        | `.agent/skills/review.md`        |
| 长方案讨论需要沉淀       | `docs/**`（讨论时）          | `.agent/rules/discussion-log.md` |
| 架构图、流程图、通信图或可编辑白板 | 按图所属模块定位源码和 PRD | 沿用用户当前选择的绘图工具与格式，核对数据流向和模块边界 |

原则：先读入口和匹配路径的规范文件，不要为了简单改动读取所有 agent 文档。

## Git 发布与自动部署

- 推送 `deploy` 会触发自动发布。上线前按 [发布说明](docs/deployment.md) 确认发布范围，只验证时使用 `build_only`。
- GitHub Actions 负责构建、打包并校验成品。服务器只接收运行所需的制品和配置，执行校验、镜像导入、容器切换与健康检查。禁止在服务器拉取源码、安装项目依赖、编译或构建镜像，手动发布与失败重试同样遵守。
- 成品缺失或校验失败时停止发布，在 GitHub 重新构建。不得重跑会在主机上构建的旧版工作流。本地开发构建配置不得进入服务器发布包。

## 测试服务器 SSH

- 继续会议跨网视频、内网穿透或 TURN 联调时，先读 [会议讨论记录](docs/meeting/discussion.md) 中最新的跨网联调交接，再核对 [TURN 部署说明](turn/README.md) 和当前运行状态。
- 仅在用户要求访问测试服务器时，从本地 `.agent/servers/test/.env` 读取 `NUBBI_TEST_SSH_HOST`、`NUBBI_TEST_SSH_PORT`、`NUBBI_TEST_SSH_USER` 和 `NUBBI_TEST_SSH_PASSWORD`。若当前 worktree 缺少该文件，可用 `git worktree list` 定位主工作区并读取同一路径。
- 由本地进程读取配置并完成 SSH 认证。不要打印文件内容、把密码放进命令行参数或日志，也不要将凭据提交到 Git。

## 工作流

```text
沟通方案
→ 更新 PRD / 方案（唯一来源）（需要时）
→ 形成完整 patch 方案
→ 提交前 review
→ 编写 / 写入代码
→ lint / build / 类型与运行验证
→ Preview / 实际交互验收
→ （用户要求时）更新 changes
→ 完成
```

方案文档（`docs/<module>/PRD.md`、模块 plan、`docs/ui/rebuild-plan.md`）是需求的唯一来源：先改方案、再改代码，两者同一 commit 保持一致；维护对话以方案为入口，详见 `.agent/rules/core.md` 的「方案优先」。

直接写远端的工具将“写入代码”与“commit”合并，因此必须把 review 前移到写操作之前。
步骤和 changes 格式详见 `.agent/skills/workflow.md`；规则约束见 `.agent/rules/core.md`。

## 测试文件

- 本项目当前不需要自动化测试。除非用户明确要求，Agent 不得创建、恢复或修改测试文件。
- 不得新增 `*.test.*`、`*.spec.*` 或位于 `test/`、`tests/` 目录中的测试代码。

## 代码注释

- 新增或修改的代码注释必须使用中文，包括单行注释、块注释和 JSDoc/TSDoc。
- 函数必须写 JSDoc/TSDoc；公开/导出的函数需用 `@param` 注明每个入参、用 `@returns` 注明出参：
  ```ts
  /**
   * 把长文本切成小段逐个推送，前端能更流畅地渲染流式输出。
   * @param text 待推送的完整文本。
   * @param emit 事件回调，用于逐段发送 text-delta 事件。
   * @returns 无返回值。
   */
  ```
- 内部函数按需补全：逻辑非显而易见（状态变更、边界处理、副作用）时同样写明入参与出参。
- 注释应说明业务意图、约束或非显而易见的原因，避免仅重复代码本身。

## 文件职责

- 手写源码单文件上限为 1500 行（含注释与空行），按完整职责封装，不为行数上限压缩语句或机械拆分；上限不是目标，职责混杂时应提前拆分。
- 文件应放在与其职责和业务归属一致的目录中，禁止为了方便而将领域专属代码放入通用目录。
- `common/` 仅用于不依赖具体业务领域、可被多个模块复用的基础能力。
- 路由请求 Schema、DTO 和协议转换属于接口层，应放在对应路由或模块目录附近。
- Controller、Service、Model 和 Route 不得相互混放职责；跨层复用前应先确认该能力是否确实与具体业务无关。
