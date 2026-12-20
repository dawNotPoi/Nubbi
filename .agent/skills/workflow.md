# 研发与交付工作流

> 适用范围：所有代码、文档、配置与脚本变更。主流程与 `AGENTS.md` 保持一致。

```text
沟通方案 → 更新 PRD（唯一来源）→ 编码 → 提交前 Review Gate → 构建/类型与实测验收 → （用户要求时）changes & commit
```

## 1. 方案优先（单一事实来源）

- 需求、接口、交互与行为口径唯一来源：`docs/<module>/PRD.md`、模块 plan、`docs/ui/rebuild-plan.md`。
- 固定顺序：**定位并更新方案段落 → 改代码 → 同一 commit 保持一致**。禁止只改代码不改方案，禁止用代码现状反向解释方案。
- 方案未定义的口径（校验阈值、默认值、错误码、提示时机、热区等）不得私自拍板；实现中新增或放宽的决策必须写回方案。
- 代码与方案冲突时，先向用户确认口径，再同步两边。
- 模块流程有较大变动时，先用用户选定工具绘图（源码存 `docs/<module>/`，覆盖数据流、模块边界与关键分支），对齐后再更新 PRD。
- 长方案讨论按 `.agent/rules/discussion-log.md` 记入 `docs/<module>/discussion.md`；暂不处理的遗留项写入对应 PRD「已知遗留」，不留在聊天记录。
- 完成后在回复中明确列出更新了哪些方案段落。

## 2. 编码与协作

- 跨前后端、页面重构、新增复合组件或涉及关键 UI/文案时，按 `.agent/skills/multi-agent-workflow.md` 执行 Gemini × 6.3 Astra 协作。
- 服务端/客户端实现遵循 `.agent/skills/code.md`、`.agent/skills/style.md` 与 `.agent/skills/client-component-architecture/SKILL.md`；模块归属查 `.agent/module-index.md`。

## 3. Review 与验证

- 编码完成后直接审查当前 diff，逐项核对 `.agent/skills/review.md`。
- 使用“写入即 commit”的远端工具时，必须把静态 Review 前移至写操作之前。
- 完成后运行对应验证（如 `cd client && npx vite build`、`cd server && npx tsc --noEmit`、lint）；**静态 Review、构建状态与浏览器实测证据必须分开汇报**。

## 4. 变更记录（仅用户要求更新 changes 或 commit 时执行）

- 追加到 `docs/changes/YYYY-MM-DD.md`（不存在时按 `docs/changes/_TEMPLATE.md` 新建），与本次变更放入同一个 commit；changes 文件自身变更无需再记录。
- 格式：

```markdown
## [HH:mm] commit: `未提交` - <message>

**提交者**: <author>
**变更文件**:
- path/to/file.ts（新建/修改）

**Review 结果**: ✅ 通过 / ⚠️ 警告 / ❌ 未通过

### 变更摘要
- 简述改动内容和原因
```

## 5. Commit 规范（仅用户明确要求 commit 时执行）

- **格式（Hook 自动校验）**：`<type>(<scope>): <subject>`
  - `type`：`feat` / `fix` / `refactor` / `docs` / `style` / `test` / `chore`
  - `scope`：`server` / `client` / `shared` / `config` / `agent`
  - `subject`：中文，简明描述变更，≤ 50 字（例：`feat(server): 新增用户登录接口`）
- **Commit 前四步**：
  1. 更新当日 `docs/changes/YYYY-MM-DD.md` 并覆盖本次全部变更。
  2. 执行 `git status` 列出工作区与暂存区全部改动文件。
  3. 询问用户是否暂存相关改动（`git add`）。
  4. 暂存后展示完整 commit message，经用户最终确认再提交。

## 6. 合并到 `deploy` 前必做

1. 本地客户端构建：`cd client && npx vite build`
2. 本地服务端类型检查：`cd server && npx tsc --noEmit`
3. 合并分支：`git checkout deploy && git merge dev/out -X theirs`
4. 处理 modify/delete 冲突：`dev/out` 删除的文件直接 `git rm`
5. 检查差异：`git diff dev/out..deploy --stat`，确认 `deploy` 特有文件未被误删
6. 合并后再次执行 build + typecheck
7. 推送 `git push origin deploy`（由 GitHub Actions 构建制品，严禁服务器本地构建）

## 7. 上下文执行效率

- **并行优先**：互不依赖的读/改操作在同一轮并行发出。
- **不重复读**：同轮已获取的文件内容不再重读。
- **合并命令**：连续 git / shell 操作合并为单次调用。
- **小改动轻量**：纯文案或格式微调跳过冗余验证，不反复确认。
