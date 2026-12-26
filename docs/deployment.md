# Deployment

推送到 `deploy` 自动触发 GitHub Actions。GitHub 负责构建、打包和验证，服务器只接收校验通过的发布包与配置。手动上线也使用同一工作流。旧版工作流和源码部署命令会在服务器构建，禁止重跑。

## 测试站 HTTPS

测试站入口为 [https://nubbi.dawnpoi.site](https://nubbi.dawnpoi.site)，使用标准 HTTPS 端口，无需显式指定端口。旧的 `:8088` 预览站和 Preview Deploy 工作流已停用，推送到 `preview` 分支不再发布独立站点。

Caddy 系统服务 `nubbi-gateway` 按子域名分发请求。主配置 `/opt/nubbi-gateway/Caddyfile` 通过 `import sites/*.caddy` 加载站点配置。新增子域名时，将 DNS 指向网关，在 `/opt/nubbi-gateway/sites/` 下添加对应的 `.caddy` 文件，校验主配置后重载服务。网关配置独立于应用部署目录，证书私钥留在主机受限状态目录内。

| 端口 | 用途 |
| --- | --- |
| TCP 80 | Caddy 处理 ACME HTTP-01 验证与续期，其他 HTTP 请求以 307 跳转到同域 HTTPS，保留路径和查询参数 |
| TCP 443 | Caddy 使用 `protocols h1 h2`，关闭 HTTP/3，避免占用 UDP 443 |
| UDP 443 | Hysteria |
| TCP 9443 | Xray VLESS Reality 已迁至此端口 |
| 8443 | Shadowsocks 保持原端口 |

在 GitHub Actions 的 Variables 中配置以下测试站取值。更换域名后同步更新 OAuth 回调白名单，并通过发布工作流重新构建前端，使 `VITE_*` 变量生效。

| GitHub Actions 变量 | 测试站取值 |
| --- | --- |
| `WEB_PORT` | `127.0.0.1:18080` |
| `CLIENT_URL`、`BETTER_AUTH_URL`、`S3_PUBLIC_ENDPOINT` | `https://nubbi.dawnpoi.site` |
| `VITE_AUTH_URL`、`VITE_SOCKET_URL` | `https://nubbi.dawnpoi.site` |
| `VITE_API_URL` | `https://nubbi.dawnpoi.site/backend` |

网关将 `/api/auth/` 转给认证服务，`/socket.io/` 转给会议服务，转发业务接口时去掉 `/backend` 前缀。网页容器仅绑定本机回环地址。`/meeting/<会议编号>` 由前端路由处理，`/nubbi-files/` 由客户端 Nginx 转发，保留原始 Host 和签名查询参数。

| OAuth 提供方 | 允许的回调地址 |
| --- | --- |
| GitHub | `https://nubbi.dawnpoi.site/api/auth/callback/github` |
| Google | `https://nubbi.dawnpoi.site/api/auth/callback/google` |

## Dawn 博客

将 `blog.dawnpoi.site` 指向上述网关。在 `sites/blog.caddy` 沿用站点的 HTTPS 和跳转规则，反向代理至 `127.0.0.1:3002`，保留应用的状态码与 `no-store`。如保留筹备页，只在网关连接失败产生 502 时返回 503。确认同一 Compose 项目中的 server 已提供公开笔记接口。博客不启动依赖，也不对公网开放 3002。

在 `sites/blog.caddy` 的 HTTPS 站点块内，用请求匹配器将 `encode zstd gzip` 限定为不带 `Range` 的 `GET` 和 `HEAD`，避免压缩分段响应。网关配置单独维护，发布博客镜像不会更新该文件。

在 GitHub 的 `production` 环境设置以下值。首次发布博客、手动全量发布或推送涉及公共部署脚本前，先配置好目录密钥。

| 类型 | 名称 | 取值 |
| --- | --- | --- |
| Secret | `BLOG_NUBBI_API_KEY` | 必填，在 Nubbi「密钥管理」签发绑定目录的「公开笔记只读」密钥 |
| Variable | `BLOG_SITE_URL` | 公开根地址，默认 `https://blog.dawnpoi.site` |
| Variable | `BLOG_NUBBI_API_URL` | 默认 `http://server:4000`，不加接口路径 |
| 可选 Variable | `BLOG_NUBBI_ROOT_NOTE_ID`、`BLOG_NUBBI_TAG` | 额外核对目录、限定必备标签 |
| 可选 Variable | `BLOG_SITE_NAME`、`BLOG_SITE_DESCRIPTION` | 站点名与简介 |
| 可选 Variable | `BLOG_GITHUB` | 填 GitHub 用户名。未设置或为空时部署文件省略此项，默认显示 `dawNotPoi`。设为单个 `-` 时写入 `BLOG_GITHUB=`，隐藏链接 |

只有正式发布博客时才将配置单独传输到 `~/nubbi-deploy/blog/.env`（0600），其中 `BLOG_NUBBI_*` 去掉 `BLOG_` 前缀。密钥禁止写入根或 server 环境文件、`VITE_*`、构建参数、镜像和发布包。缺少密钥会在 SSH 前失败。其他服务发布时保留博客配置。

手动运行 Deploy 选择包含新流程的分支。首次单独上线、轮换密钥或只更新博客时用 `service=blog`，沿用线上根与 server 环境文件，不更新端口或重启主站。工作流在注入部署凭据前确认只有博客被选中。旧提交缺少范围输出或额外选中其他服务时会终止发布。仅博客部署步骤只接收 SSH 凭据和 `BLOG_*` 配置。手动 `service=all`（默认）更新全部服务。推送按变更范围选择，单独修改 `blog/**`（包括 `blog/README.md`）只更新博客。

```bash
gh workflow run deploy.yml --ref deploy -f branch=deploy -f service=blog -f build_only=true
gh workflow run deploy.yml --ref deploy -f branch=deploy -f service=blog
```

先确认仅构建通过，再执行第二条。CI 在断网容器中检查 `/robots.txt` 和静态资源返回 200，无密钥首页返回 503。发布后先查回环地址的 `/robots.txt` 确认进程存活，再要求 `/` 和 `/sitemap.xml` 均返回 200。另从公网核对 [首页](https://blog.dawnpoi.site/) 与 [站点地图](https://blog.dawnpoi.site/sitemap.xml) 的文章范围和域名。

检查失败会停止后续更新，已切换的容器不会自动回滚。若密钥或授权根失效，先修复 production 配置，再单独重发博客。代码回滚时在当前可信的 Deploy 工作流中将 `branch` 指向已知可用且含本流程的提交 SHA，选择 `service=blog`，由 GitHub 重新构建和校验后发布。前一目录仅保留一轮，不能靠恢复目录还原镜像。

## RustFS 文件存储

后端依赖 Compose 中的 RustFS。首次部署前按 [RustFS 部署说明](../rustfs/README.md) 在根 `.env` 配置管理员密钥、应用密钥、文件域名和允许的网页来源。后端使用内网 S3 地址处理元数据和完成分片，浏览器通过独立的文件域名直传和读取对象。RustFS 就绪并完成私有桶初始化后，后端才启动。

通过 GitHub Actions 发布后端时，未在 GitHub 配置的存储项从 `~/nubbi-deploy/.env` 继承。切换目录前核对 `RUSTFS_ACCESS_KEY`、`RUSTFS_SECRET_KEY`、`S3_ACCESS_KEY_ID`、`S3_SECRET_ACCESS_KEY` 和 `S3_PUBLIC_ENDPOINT`。启用 TURN 时还会检查其他容器发布的中继端口。预检失败时，修正配置或等待临时中继释放端口，再重新运行失败的发布作业。

测试站没有独立文件域名时，默认桶可将 `S3_PUBLIC_ENDPOINT` 设为 `CLIENT_URL` 所在的 HTTP(S) 来源，不含路径。客户端 Nginx 将对象传输转发到 Compose 内网，不转发 Cookie 和账号令牌。分享链接仍由 Nubbi 签发，过期时间与对象地址分开计算。站点启用 HTTPS 时同步修改网页来源、签名地址和 CORS。更换桶名时需同步调整代理路径。

## 会议 TURN 服务

项目包含独立的 coturn 容器，初始化方法、端口和 TLS 配置见 [TURN 部署说明](../turn/README.md)。服务器首次创建 `turn/.env` 后，后端部署脚本会校验并启动 TURN。尚未配置的环境保持原来的部署范围。

`turn/.env` 和证书不进入 Git、镜像或发布包。GitHub Actions 切换发布目录时保留服务器已有配置，不会自动生成公网地址或轮换密钥。TURN 需要额外开放 UDP 中继端口，不能仅配置网站的 HTTP 反向代理。

当前 Actions 使用部署用户的 `~/nubbi-deploy/turn/.env`。每次切换目录前会核对副本内容并将权限设为 `0600`。联合发布后会检查后端和 coturn 的运行配置是否一致。首次只在服务器添加配置、没有代码变更时，可在 Actions 手动运行 Deploy 并选择已包含 TURN 的发布分支。只发布前端不会启动 TURN。

上线前确认同一台主机没有其他中继占用 TCP/UDP 3478 和 UDP 49160–49200。网页使用 HTTPS，接口与 Socket.IO 使用可达的安全入口。TURN 的 UDP/TCP 入口与网页证书分开配置。上线后还需从不同网络实际入会，确认媒体收发。

## 服务器准备

目标主机使用 Linux amd64、Docker Engine、Docker Compose 插件、Bash、curl、tar 和 sha256sum。部署账号可通过 SSH 登录并操作 Docker。服务器无需 Git、Node.js、pnpm 或项目源码。不要在服务器安装项目依赖、编译项目或构建镜像。

将业务配置保存在 GitHub Actions 的 Secrets 和 Variables。工作流单独生成并传输 `server/.env` 与根配置，不把它们放入制品。已配置的存储、端口、TURN 和证书按上文保留。

确保后端容器可以连接 MongoDB。当前工作流未显式传入 `MONGO_DB_NAME`，服务端使用默认库名 `Nubbi`。以下示例假设 MongoDB 在同一网络内以 `mongo` 为服务名，且应用直接对外提供 HTTP 服务。使用 Caddy 的测试站请按[测试站 HTTPS](#测试站-https) 配置端口和 URL，避免与网关争用 TCP 80。

```env
MONGO_URI=mongodb://mongo:27017/nubbi
MONGO_DB_NAME=Nubbi
SERVER_PORT=4000
SOCKET_PORT=4040
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://your-api-domain-or-ip
CLIENT_URL=http://your-domain-or-ip
AUTH_GITHUB_ID=
AUTH_GITHUB_SECRET=
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=
EMAIL_USER=
EMAIL_PASS=
EMAIL_FROM=
```

以下为根 `.env` 中可选的宿主机端口映射。

```env
WEB_PORT=80
SERVER_PORT=4000
SOCKET_PORT=4040
```

`WEB_PORT`、`SERVER_PORT` 和 `SOCKET_PORT` 分别映射到容器的 80、4000 和 4040 端口。GitHub Actions 未指定时保留已有映射。部署生成的 `server/.env` 固定写入 `SERVER_PORT=4000` 和 `SOCKET_PORT=4040`，即使宿主机使用其他端口，博客仍可通过 `http://server:4000` 访问 API。

The frontend is built before it is uploaded to the server. The frontend Nginx
container only serves the already-built `client/dist` files with `gzip`
compression enabled for text/JS/CSS/JSON/SVG responses (disabled on `/nubbi-files/files/`),
long-lived immutable caching (`max-age=31536000, immutable`, `=404` on missing
files) for Vite content-hashed `/assets/`, and `Cache-Control: no-cache` on
`index.html` and SPA fallback routes so fresh releases take effect on a normal
refresh without manual hard reload. API and Socket.IO requests are made directly
to the backend URLs configured at build time.

Set `VITE_API_URL` to the public backend HTTP origin, for example
`http://your-domain-or-ip:4000`. Leave `VITE_AUTH_URL` empty when auth uses the
same backend origin as `VITE_API_URL`; set it only when auth is served from a
different origin. Set `VITE_SOCKET_URL` to the public Socket.IO origin, for
example `http://your-domain-or-ip:4040`.

The backend CORS policy is intentionally permissive for now so external browser
clients can call the API directly. Tighten it later if the API surface needs
origin-level restrictions.

Do not put high-privilege secrets in `VITE_` variables. Vite embeds them into
browser assets. If `VITE_GITHUB_TOKEN` is still needed, use a minimal-scope token
or move the upload flow behind the server later.

## GitHub secrets

Set these in GitHub repository settings:

- `DEPLOY_HOST`: server IP or domain
- `DEPLOY_USER`: SSH user
- `DEPLOY_SSH_KEY` or `DEPLOY_PASSWORD`: SSH credential for the deployment user. A configured private key takes priority.
- `DEPLOY_PORT`: optional SSH port, defaults to `22`

## Deploy flow

推送到 `deploy` 会自动执行。工作流从上次成功的自动发布算起，检查最终文件差异及每次提交涉及的路径。即使失败后完整回退，受影响的服务也会重新发布，替换可能未通过健康检查的容器。仅变更仓库根目录下的 `docs/**` 且没有待恢复服务时跳过部署。PR 只验证。首次或手动全量发布时，在 Actions 选择包含新流程的 `deploy` 分支并以 `deploy` 为目标。不要从旧版默认分支手动运行发布。

在开发分支复核整套制品时勾选 `build_only`，也可执行下列命令。

```bash
gh workflow run deploy.yml --ref dev/out -f branch=dev/out -f build_only=true
```

仅检查主机时勾选 `check_host_only`，GitHub 会只读检查 SSH、Docker、资源和当前容器，不上传文件、不切换服务。两项同时勾选时仅构建，始终不连接服务器。

```bash
gh workflow run deploy.yml --ref deploy -f check_host_only=true
```

正式发布与仅构建共用复合构建校验流程（`.github/actions/build-and-verify`）：正式发布在同一 Runner 内完成变更检测、缓存并行校验（前端并行运行带 `.eslintcache` 的 ESLint、增量 `tsc` 与 `vite build`，后端/MCP 启用 Docker Buildx 层缓存并由 `actions/cache` 持久化）、打包校验与部署，省去多 Job 排队、重复检出和运行内制品往返；`pull_request` 与 `build_only` 使用不绑定生产环境的独立验证作业，`build_only` 仍上传 `nubbi-release` 供核验。GitHub 把选中的网页成品、镜像归档和校验信息，与运行所需的 Compose 文件、Nginx 配置、RustFS 初始化和部署脚本打成 `nubbi-release.tgz`。在独立目录解包验证，使用 Compose 创建但不启动应用容器，核对镜像后清理。禁止临时构建或拉取应用镜像。临时制品保留一天，过期后在 GitHub 重新构建。

项目名固定为 `nubbi-deploy`。部署阶段复用单条 OpenSSH `ControlMaster` 连接（优先使用 `DEPLOY_SSH_KEY`，密码认证使用 OpenSSH 原生 `SSH_ASKPASS`，不在 Runner 安装 `sshpass`）。当且仅当本次只更新前端、且线上 `docker-compose.yml`、`client/nginx.conf` 与 `WEB_PORT` 未变、`client` 容器已在运行且主机具备 `rsync` 时，走前端快速通道：先以硬链接备份当前 `client/dist` 至 `~/nubbi-deploy.prev/client/dist`，再通过 `rsync --checksum --delay-updates --delete-after` 增量同步静态文件到原挂载目录（保持挂载 inode 不变、无需重建 Nginx 容器），最后校验 `index.html` SHA-256 与 HTTP 健康检查。涉及后端/MCP、配置变更或条件不满足时，自动回退全量发布：上传已校验的 `nubbi-release.tgz` 并核对上传前后 SHA-256，在 `~/nubbi-deploy.next` 预检并顺序导入镜像，切换目录并重建受影响容器。缺少制品或校验失败时停止。应用镜像仅从发布包导入，RustFS、初始化工具与 Nginx 使用现成镜像。工作区自动加载的 `docker-compose.override.yml` 仅用于本地开发，不随包分发。

后端和自托管 TURN 先就绪，再依次发布 MCP、博客和前端。每次只重建选中的应用容器，健康检查失败会阻止后续步骤。已更新的服务不会自动回滚，前一次目录保存在 `~/nubbi-deploy.prev`。生产发布不会因新的推送自动中断正在执行的切换。

发布脚本会保留现有 Nginx 挂载的 `client/dist`、`client/nginx.conf` 和 TURN 挂载的 `turn/certs`。只更新后端或 MCP 时可以连续发布。若前置服务未通过检查，当前目录仍保留原前端，后续重启 Nginx 也不会提前启用未发布的网页。

## 发布后运维

在服务器的 `~/nubbi-deploy` 目录中查看服务日志。

```bash
docker compose logs -f server
docker compose logs -f client
```

Restart:

```bash
docker compose restart
```

Stop:

```bash
docker compose down
```

Keep the volumes unless you intentionally want to remove uploaded files and the
MongoDB data.
