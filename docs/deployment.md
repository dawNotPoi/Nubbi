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

确保后端容器可以连接 MongoDB。以下示例假设 MongoDB 在同一网络内以 `mongo` 为服务名，且应用直接对外提供 HTTP 服务。使用 Caddy 的测试站请按[测试站 HTTPS](#测试站-https) 配置端口和 URL，避免与网关争用 TCP 80。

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

Optional root `.env` values for Docker Compose:

```env
WEB_PORT=80
SERVER_PORT=4000
SOCKET_PORT=4040
```

`WEB_PORT` controls the host port mapped to the frontend container's port 80.
`SERVER_PORT` maps the API container port 4000, and `SOCKET_PORT` maps the
WebSocket container port 4040. Automatic deployments preserve existing
`WEB_PORT`, `SERVER_PORT`, and `SOCKET_PORT` values when they are not set in
GitHub Actions variables/secrets. Set a port explicitly when you want to change
the public mapping.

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

推送到 `deploy` 会自动执行。GitHub 对比该分支上一次成功推送的提交，包含中间取消、失败或跳过的改动。仅变更文档且没有未发布的运行改动时跳过部署。PR 只验证。首次或手动全量发布时，在 Actions 选择包含新流程的 `deploy` 分支并以 `deploy` 为目标。不要从旧版默认分支手动运行发布。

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

后端和自托管 TURN 先就绪，再发布 MCP，最后更新前端。每次只重建选中的应用容器，健康检查失败会阻止后续步骤。已更新的服务不会自动回滚，前一次目录保存在 `~/nubbi-deploy.prev`。生产发布不会因新的推送自动中断正在执行的切换。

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
