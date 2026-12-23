# 提交前代码与 UI Review 清单

> 适用阶段：形成完整 patch 后、commit（或远端写操作）前。
> 汇报原则：**静态审查结论、构建/类型结果、浏览器实测证据必须分开记录**；无浏览器证据不得宣称视觉验收通过。

## 1. 架构与技术栈（最高优先级）

- [ ] 服务端遵守 `Route → Controller → Service/Model`，无跳层、无循环依赖
- [ ] 业务路由使用类型化注册器与 `zod/v3` 自动推导，无重复 `parse()` 或断言绕过校验
- [ ] 客户端目录归属正确，新增/重构页面与复合组件遵守 `client-component-architecture`（`PascalCase/index.tsx` 单主组件默认导出、无多导出桶、无跨兄弟包穿透、纯 TS 引擎不进 `hooks/`）
- [ ] 共享层未反向导入 `views/`；`common/` 无业务耦合；`blog/` 未导入兄弟工程
- [ ] 未引入禁止的重量级替代框架（Redux / Prisma / tRPC / AntD 等），未重新执行 `shadcn init`
- [ ] 配置与密钥统一走 `env`，无硬编码；组件未直接读写 Cookie / LocalStorage

## 2. 代码质量与规范

- [ ] 手写源码单文件 ≤ 1500 行，无为压行数机械拆分或压缩语义
- [ ] 无 `any`；公开函数与组件类型完整；纯值常量 `UPPER_SNAKE_CASE`，其余按 `code.md` 命名
- [ ] 新增/修改注释为中文，公开函数具备完整 `@param` / `@returns` JSDoc
- [ ] 错误处理完善，无静默吞错或回调嵌套；未新增/修改自动化测试文件
- [ ] 删除代码前已确认无调用方

## 3. UI 与双端交互（涉及 `client/src/**` 必查）

- [ ] 色彩严格消费 `client/src/theme.css` 语义 Token，符合 Clarity 白·灰·蓝叠层（Sidebar 普通导航保持中性，无大面积渐变/玻璃拟态/彩色 Dashboard）
- [ ] Desktop 与 Mobile（`< 768px`）走各自交互模型（Mobile 不渲染 Desktop Sidebar、二级页隐藏底栏、无 hover-only 关键操作）
- [ ] 触控热区、safe area、软件键盘、`100dvh`、长文本溢出、焦点与键盘可达性无异常
- [ ] Sheet 复用 `components/ui/sheet.tsx` 且 `VirtualKeyboardProvider` 在 `Drawer.Root` 内部；Portal 点击不冒泡
- [ ] 图标统一 `lucide-react`（第三方品牌用 `react-icons`），无 `translate-y`/负 margin 修基线，图标按钮有 `aria-label`

## 4. 品牌与业务边界

- [ ] 唯一 Logo 为「04 · 澄光极光章」，Sidebar / Auth / 手机首页 / favicon 同源，≤ 20px 和 favicon 使用光学增强版，无重复底框或圆角裁剪
- [ ] 未改变既有权限、确认、保存、删除、恢复、上传等业务语义；危险动作保留独立确认
- [ ] 未引入无真实后端契约支撑的假按钮、假搜索或占位入口
- [ ] 涉及需求/接口/交互/口径变化时，已同步更新对应 `docs/<module>/PRD.md`（归属见 `.agent/module-index.md`）

> 如用户要求 commit，按 `.agent/skills/workflow.md` 第四、五步更新 `docs/changes/YYYY-MM-DD.md` 并展示 `git status` 与完整 commit message 待确认。
