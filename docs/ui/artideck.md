# Nubbi 的 Artideck 设计工作流

「Nubbi 内部设计工具」指仓库配置的 **Artideck**。Agent 在项目根目录通过本地 CLI 读写画板、回看反馈和取得预览地址。适用于页面、弹窗、移动端 Sheet 和需要对照评审的交互原型。

品牌、主题和交互以 [UI 重构计划](./rebuild-plan.md)、[UI 规范](../../.agent/skills/style.md) 及对应模块 PRD 为准。先按需求确认要看的界面和状态，再复用现有主题、品牌资产和真实业务操作。

## 找到并打开已有画板

从 Nubbi 仓库根目录执行。Windows 启动入口是 [`adeck.cmd`](../../.artideck/adeck.cmd)，它通过 WSL 的 `Ubuntu` 运行项目内的 Artideck。

```powershell
.\.artideck\adeck.cmd get --project-dir . --format brief
.\.artideck\adeck.cmd start --background --no-open --artifact artboard/meetings-workspace
.\.artideck\adeck.cmd check --artifact artboard/meetings-workspace --format brief
```

`get` 可在服务停止时列出画板。`start` 返回本地预览地址，`check` 等待服务校验画板并列出警告。已有的会议画板为 `artboard/meetings-workspace`，其中 `canvas.json` 引用 `pages/desktop.html` 和 `pages/phone.html`。以 `get` 返回的当前工作区清单为准。

在已经配置好项目内依赖的 Linux 工作区，可将上述命令的调用前缀换为 `bash .artideck/tools/run.sh`。

## 新建设计或修改设计

1. 先用 `get` 查找对应画板。若需查看结构，加上 `--artifact artboard/<画板ID> --source`。
2. 对现有设计迭代时沿用画板 ID 和画板内容；新设计使用对应模块的可读 ID。画板目录是 `.artideck/artifacts/artboard/<画板ID>/`，其中 `canvas.json` 配置视图、尺寸和布局，`pages/` 存放各视图的 HTML、样式和需要的本地资源。桌面和手机需要对比时，用同一画板的独立视图呈现。
3. 用目标 ID 运行 `start` 和 `check`。给用户看效果时，默认直接打开 `start` 返回的 Artideck 画板页并切到本轮评审的视图，保留画板的页面切换和评论工具。单独的 HTML 预览用于调试或用户指定的独立展示。
4. 验证需要评审的视图，交付画板 ID、实际可用的画板地址和本轮重点。构思阶段使用示例数据，用户确认后再进入 PRD 与业务实现流程。

## 当前会话打不开时

- 先检查当前工作区能否看到 `.artideck/tools/node_modules/artideck/bin/ryugi.cjs`。仓库跟踪启动脚本，本地依赖和画板默认由 Git 忽略，所以新的工作树或远程会话可能缺少安装文件和历史设计。
- Windows 启动脚本依赖 WSL。发生 `Wsl/Service/E_ACCESSDENIED` 时，可以直接调用已安装的 CLI 做本地只读检查，确认安装版本及可用画板。

  ```powershell
  node .artideck/tools/node_modules/artideck/bin/ryugi.cjs --version
  node .artideck/tools/node_modules/artideck/bin/ryugi.cjs get --project-dir . --format brief
  ```

- 本地服务启动还需要当前会话能写入 Artideck 运行状态目录。若 `start` 报权限错误、缺少依赖或未返回可访问的地址，汇报具体错误，并提供当前可用的画板文件。用户要求使用本地工具时，切换到 Figma 等外部服务前先确认。
