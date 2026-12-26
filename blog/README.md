# Dawn

一个用 Vue 3 和 TypeScript 写的个人博客。首页展示最近五篇，文集支持搜索、按标签筛选和翻页，文章可直接通过链接访问。Vite 分别构建浏览器脚本和 Vue 服务端渲染入口，Express 交付 HTML 和静态资源。

## 单独运行

把整个 `blog/` 文件夹放在任意位置，在该目录里执行以下命令。使用 Node.js 22.12+ 和 pnpm 10.12.4。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开 [本地首页](http://127.0.0.1:3002)。首次开发启动可直接阅读 [content](./content) 中的六篇示例。它们独立于 Nubbi 账号，内容和日期均用于本地演示。保留目录内的 `pnpm-workspace.yaml` 与 `pnpm-lock.yaml` 即可独立安装。

## 接入 Nubbi

1. 在 Nubbi 中选一篇笔记作为目录，例如「随笔」。这篇笔记只用来划定范围，可以保持私密。先检查它下面有哪些笔记已经公开。
2. 电脑从左下角账户菜单、手机从「更多」进入「密钥管理」。创建「公开笔记只读」密钥，选择上面的目录。密钥只显示一次，保存在博客服务端。
3. 将 [.env.example](./.env.example) 复制为 `.env.local`，填写以下配置后重启。部署平台注入的变量优先。请勿将密钥写进浏览器配置、仓库或带 `VITE_` 前缀的变量。

```dotenv
NUBBI_API_URL=https://api.example.com
NUBBI_API_KEY=替换为公开笔记只读密钥
BLOG_SITE_URL=https://blog.example.com
```

4. 在目录中写好一篇笔记，保存后打开「公开发布」。博客在下一次请求时就能读到它。撤回或移出目录后，原链接返回 404。

### 哪些内容会出现

| 笔记 | 博客的处理 |
| --- | --- |
| 作为授权根的「随笔」 | 不展示根本身 |
| 「随笔」下的新笔记、草稿、未公开的子笔记 | 保持私密。创建密钥、移动笔记和给父级开启公开均不会改变子笔记的开关 |
| 「随笔」下主动公开的文章 | 只展示未删除、无密码的文章。已公开文章之后保存的更改会同步显示 |
| 中间目录 | 普通私密目录只用于组织，可单独公开后代。直接上级也公开且在收录范围时，其标题才作为分类显示 |
| 受密码保护或移入回收站的分支 | 整个分支排除。恢复或取消密码后仍按原有公开开关判断 |
| 其他目录中的公开笔记 | 不收录，直接访问也不能读取 |

如果文章已经公开，想私下修改草稿，请先关闭「公开发布」。外部搜索引擎上已收录的摘要可能要等下次抓取才消失。

### 可选配置

- 密钥已绑定一个目录，`NUBBI_ROOT_NOTE_ID` 可额外核对目录 ID。填错会拒绝读取。更换目录应重新签发密钥。
- `NUBBI_TAG` 可限定全站只收录含某个标签的公开笔记。访客的搜索和标签筛选只能在此基础上继续缩小范围。
- `NUBBI_API_URL` 填服务根地址，不加接口路径。默认 `http://127.0.0.1:4000`，公网请使用 HTTPS。
- 配置了密钥时自动使用 Nubbi，也可显式设置 `BLOG_SOURCE=nubbi`。未接入上游的开发模式可读取本地示例。明确设置 `BLOG_SOURCE=local` 会公开本地 `content/` 下的 Markdown，请先移除不想展示的文件。

### 旧版升级

先升级 Nubbi 主服务与主客户端，再创建目录密钥并更新博客配置。移除旧的 `BLOG_SOURCE=public`、`BLOG_SOURCE=token` 和 `NUBBI_API_TOKEN` 设置。原「博客只读」和通用密钥都不能直接使用。更换成功后，可以在密钥管理中撤销不再使用的旧凭证。

博客仅通过服务端请求 `/open/notes`、`/open/notes/:id` 和 `/open/notes/index`。授权根失效、密钥错误或上游不可用时返回 503，避免误展示其他文章来源。站点文章链接保持 `/blog/:id`。

## 系列与站内引用

在 Nubbi 笔记的「更多 → 文章系列」里填写同一个系列名称和各篇的正整数顺序。两项清空即移出系列。只对当前博客收录的文章排序和计数，系列设置不改变公开状态。直接使用 Nubbi API 时可向 `PUT /note/series` 提交 `{ "noteId": "笔记 ID", "series": { "name": "学习日志", "order": 1 } }`，清除时传 `series: null`。

在主站客户端的构建环境设置 `VITE_BLOG_SITE_URL` 为博客公开根地址（本地可用 `http://127.0.0.1:3002`），重启主站后输入 `@` 即可搜索公开标题或标签。只读密钥始终留在博客服务端。编辑器保存普通 Markdown 链接 `[文章标题](/blog/文章ID)`。标题取插入时的值；正文中的文章链接在新标签页打开，系列翻篇保留原文集上下文。

## 搜索收录与分享

- 将 `BLOG_SITE_URL` 设为公开站点的 HTTP(S) 根地址，不带路径、查询或片段。留空或无效时页面带 `noindex`，不提供站点地图。用本地示例预览时请留空。
- 首页、文集分页与正文由服务端输出标题、简介、规范链接和结构化数据。分享卡片优先使用文章封面。可以在 Note 的 `meta.excerpt` 中指定摘要，未填写时从正文提取首个段落。
- 在公开站点确认 `/robots.txt` 和 `/sitemap.xml` 可访问，将后者提交给搜索引擎。每 1,000 篇分片，撤回会同步移出地图。搜索、标签和排序变体不参与收录，文章地址会去掉来源参数。反向代理请保留 HTML 与地图的 `no-store`。

## 写本地文章

文件名使用小写字母、数字和连字符。比如 `content/blue-hour.md` 对应 `/blog/blue-hour`。前两行分别写标题和日期、标签，多个标签用半角逗号隔开。第一段文字会用于文集摘要。

```md
# 蓝调时刻
<!-- 2026-12-01 | 摄影, 随笔 -->

在山下等了十五分钟，路灯终于亮了。

## 放慢快门

把相机架在栏杆上，等下一班车。
```

图片放在 `public/`，Markdown 中用 `![图注](/photo.webp)` 引用。正文支持表格、脚注、任务清单、提示块和代码高亮。Mermaid 在接近可见区域时才载入，渲染失败时可读源码。原始 HTML 按文字显示。

## 换成自己的站点

- `BLOG_SITE_NAME`、`BLOG_SITE_DESCRIPTION` 控制昵称与首页一句话。`BLOG_GITHUB` 填 GitHub 用户名，省略时默认显示 `dawNotPoi`。独立运行时在环境文件中写 `BLOG_GITHUB=` 即可隐藏链接。
- 使用本仓库的 GitHub Actions 部署时，变量 `BLOG_GITHUB` 未设置或留空都会沿用默认用户名。设为单个 `-` 才会在 `blog/.env` 中写入 `BLOG_GITHUB=`，隐藏链接。
- `BLOG_SITE_URL` 填生产站点的完整根地址，用于规范链接。`HOST` 默认限本机，`PORT` 默认 3002。
- [public](./public) 下的 `dawn-avatar.jpg` 用于页头和站点图标。`sea.webp` 与 `sea-night.webp` 为明暗主题插画，更换时一并替换两个 `-small.webp` 小尺寸版本。
- 在 [theme.css](./src/styles/theme.css) 调整全站颜色与宽度。阅读器专用颜色在 [colors.css](./src/views/Reader/colors.css)。

## 构建与运行

```sh
pnpm lint
pnpm typecheck
pnpm build
pnpm start
```

生产启动前设置文章来源。运行需要 Node、`serve.mjs`、`package.json`、独立锁文件、生产依赖和整个 `dist/`。使用本地来源时还需要 `content/`。打包机完成构建后，可在独立目录用 `pnpm install --prod --frozen-lockfile` 验证成品。请勿把服务端目录直接作为静态站点公开。

### 独立 Docker 运行

在开发机的本目录准备仅供运行时读取的 `.env`，按上文填写 `NUBBI_API_URL`（容器可达的服务根地址）、`NUBBI_API_KEY` 与 `BLOG_SITE_URL`。在本目录执行以下命令。

```sh
docker build -t dawn-blog .
docker run --rm --env-file .env -e HOST=0.0.0.0 -e PORT=3002 -e BLOG_SOURCE=nubbi -p 127.0.0.1:3002:3002 dawn-blog
```

镜像使用独立锁文件完成检查和构建，以非特权用户监听 `0.0.0.0:3002`，不包含环境文件或示例文章。`/robots.txt` 可检查进程存活，首页和 `/sitemap.xml` 可验证授权与公开地址。生产镜像由 GitHub Actions 构建，部署主机只导入校验后的镜像。

## 目录

| 位置 | 职责 |
| --- | --- |
| [serve.mjs](./serve.mjs) | HTTP 入口、配置加载、静态资源和开发中间件 |
| [server/render.ts](./server/render.ts) | 路由、页面快照与 SSR |
| [server/seo](./server/seo) | 规范链接、分享卡片、结构化数据、抓取规则与站点地图 |
| [server/sources](./server/sources) | 统一文章接口、本地 Markdown 与 Nubbi 公开笔记适配器 |
| [server/markdown](./server/markdown) | Markdown 解析、标题锚点、代码与图文 |
| [src/views](./src/views) | 首页、文集与阅读页 |
| [src/components/SiteHeader](./src/components/SiteHeader) | 导航、主题、搜索和快捷键 |

[来源记录](./docs/upstream.md)
