# Deployment

The default deployment path is Docker Compose, triggered by GitHub Actions over
SSH.

## RustFS 文件存储

后端依赖 Compose 中的 RustFS。首次部署前按 [RustFS 部署说明](../rustfs/README.md) 在根 `.env` 配置管理员密钥、应用密钥、文件域名和允许的网页来源。后端使用内网 S3 地址处理元数据和完成分片，浏览器通过独立的文件域名直传和读取对象。RustFS 就绪并完成私有桶初始化后，后端才启动。

通过 GitHub Actions 发布后端时，未在 GitHub 配置的存储项从 `~/nubbi-deploy/.env` 继承。切换目录前核对 `RUSTFS_ACCESS_KEY`、`RUSTFS_SECRET_KEY`、`S3_ACCESS_KEY_ID`、`S3_SECRET_ACCESS_KEY` 和 `S3_PUBLIC_ENDPOINT`。启用 TURN 时还会检查其他容器发布的中继端口。预检失败时，修正配置或等待临时中继释放端口，再重新运行失败的发布作业。

测试站没有独立文件域名时，默认桶可将 `S3_PUBLIC_ENDPOINT` 设为 `CLIENT_URL` 所在的 HTTP(S) 来源，不含路径。客户端 Nginx 将对象传输转发到 Compose 内网，不转发 Cookie 和账号令牌。分享链接仍由 Nubbi 签发，过期时间与对象地址分开计算。站点启用 HTTPS 时同步修改网页来源、签名地址和 CORS。更换桶名时需同步调整代理路径。

## 会议 TURN 服务

项目包含独立的 coturn 容器，初始化方法、端口和 TLS 配置见 [TURN 部署说明](../turn/README.md)。服务器首次创建 `turn/.env` 后，后端部署脚本会校验并启动 TURN。GitHub 发布使用已构建的镜像，手动源码部署在本机构建。尚未配置的环境保持原来的部署范围。

`turn/.env` 和证书不进入 Git、镜像或发布包。GitHub Actions 切换发布目录时保留服务器已有配置，不会自动生成公网地址或轮换密钥。TURN 需要额外开放 UDP 中继端口，不能仅配置网站的 HTTP 反向代理。

当前 Actions 使用部署用户的 `~/nubbi-deploy/turn/.env`。每次切换目录前会核对副本内容并将权限设为 `0600`。联合发布后会检查后端和 coturn 的运行配置是否一致。首次只在服务器添加配置、没有代码变更时，可在 Actions 手动运行 Deploy 并选择已包含 TURN 的发布分支。只发布前端不会启动 TURN。

上线前确认同一台主机没有其他中继占用 TCP/UDP 3478 和 UDP 49160–49200。网页使用 HTTPS，接口与 Socket.IO 使用可达的安全入口。TURN 的 UDP/TCP 入口与网页证书分开配置。上线后还需从不同网络实际入会，确认媒体收发。

## Server prerequisites

Install these on the server:

- Git
- Docker Engine
- Docker Compose plugin

Clone the repository on the server:

```bash
mkdir -p /var/www
cd /var/www
git clone https://github.com/weixiaoing/Nubbi.git
cd Nubbi
```

Create `server/.env` on the server. This file must not be committed.

Configure a MongoDB endpoint reachable from the backend container. For example, when a MongoDB service named `mongo` is available on the same network:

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
container only serves the already-built `client/dist` files. API and Socket.IO
requests are made directly to the backend URLs configured at build time.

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

Run the first Docker deployment manually once:

```bash
bash scripts/deploy-docker.sh master
```

## GitHub secrets

Set these in GitHub repository settings:

- `DEPLOY_HOST`: server IP or domain
- `DEPLOY_USER`: SSH user
- `DEPLOY_SSH_KEY` or `DEPLOY_PASSWORD`: SSH credential for the deployment user. A configured private key takes priority.
- `DEPLOY_PORT`: optional SSH port, defaults to `22`

## Deploy flow

推送到 `deploy` 或手动运行 Deploy 可发布。只想验证构建时，选择包含新流程的工作流分支，填写目标分支并勾选 `build_only`。例如在开发分支复核整套产物时运行以下命令。

```bash
gh workflow run deploy.yml --ref dev/out -f branch=dev/out -f build_only=true
```

仅构建模式在新的 GitHub 运行器上下载客户端制品、导入后端、TURN 和 MCP 镜像。Compose 禁止构建和拉取，只创建容器，核对镜像后清理。此步骤不启动业务，也不登录部署主机。构建和导入使用同一提交，临时制品保留一天。正式发布重新验证本次选中的提交，使用本次运行的制品。

正式发布适用于 Linux amd64 主机，项目名固定为 `nubbi-deploy`。GitHub 将所需产物与代码同步至 `~/nubbi-deploy.next`。服务器先预检并顺序导入镜像，再切换发布目录。导入失败时检查运行日志、磁盘空间和制品完整性，不在部署主机上重新构建。RustFS、初始化工具与 Nginx 沿用 Compose 中的现成镜像。

后端和自托管 TURN 先就绪，再发布 MCP，最后更新前端。每次只重建选中的应用容器，健康检查失败会阻止后续步骤。已更新的服务不会自动回滚，前一次目录保存在 `~/nubbi-deploy.prev`。生产发布不会因新的推送自动中断正在执行的切换。

发布脚本会保留现有 Nginx 挂载的 `client/dist`、`client/nginx.conf` 和 TURN 挂载的 `turn/certs`。只更新后端或 MCP 时可以连续发布。若前置服务未通过检查，当前目录仍保留原前端，后续重启 Nginx 也不会提前启用未发布的网页。

## Manual commands

Deploy:

```bash
pnpm --dir client install --frozen-lockfile
pnpm --dir client build

# Upload this repository, including client/dist, to the server first.
cd /var/www/Nubbi
bash scripts/deploy-docker.sh master
```

View logs:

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

## PM2 fallback

`scripts/deploy.sh` is kept as a non-Docker fallback. The GitHub Actions workflow
uses Docker by default.
