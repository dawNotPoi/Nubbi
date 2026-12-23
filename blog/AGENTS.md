# Dawn 博客开发约定

- 这是独立 Vue 3 + Vite SSR 项目。先读 README，位于 Nubbi 仓库内时同时遵循根规范和 docs/blog/PRD.md 的当前约定。
- 在博客目录内使用 pnpm，保留自己的锁文件。禁止导入兄弟工程源码。新增复合组件以 PascalCase 目录和 index.vue 为入口，专属样式与组合式函数就近放置。
- 只做公开阅读。密钥仅在 server 使用，Nubbi 按密钥归属复核发布、密码与删除状态，博客只接收并校验公开字段。文章、搜索与站点地图共用来源。只允许 Markdown 渲染器生成的 HTML 进入正文。
- 使用 script setup、TypeScript 严格模式和中文注释。函数和导出声明写 JSDoc，公开函数写清每个 @param 和 @returns。禁止 any。手写源码单文件不超过 200 行。
- 色彩放在主题文件，维护明暗、键盘和手机触控体验。组件不直接访问 Cookie 或 Storage。
- 交付前运行 pnpm lint、pnpm typecheck 和 pnpm build，核对实际阅读流程。没有明确要求时不创建或修改测试文件。
