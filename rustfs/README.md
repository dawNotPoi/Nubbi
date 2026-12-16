# Nubbi 文件存储

Compose 启动单节点 RustFS，将对象、桶配置和权限保存在 `rustfs_data` 命名卷中。Express 用内网地址 `http://rustfs:9000` 管理上传任务并签发临时 URL。浏览器直接访问 `S3_PUBLIC_ENDPOINT` 上传和读取文件。MongoDB 保存文件元数据、权限和上传任务，Nubbi 校验分享链接的 HMAC 签名。备份和恢复时需要同时保留 MongoDB 与对象卷。

## 首次启动

1. 参考根目录的 [.example.env](../.example.env)，将所需项加入根 `.env`。已有部署保留既有端口和应用变量。分别生成两份随机密钥，例如执行两次 `openssl rand -hex 32`，填入 `RUSTFS_SECRET_KEY` 与 `S3_SECRET_ACCESS_KEY`。管理员和应用各有独立的 access key，以便单独轮换。生产配置文件应只允许部署用户读取。
2. 将 `S3_PUBLIC_ENDPOINT` 设为浏览器能访问的文件 origin，例如 `https://files.example.com`。在 `S3_CORS_ORIGINS` 中填前端的完整 origin，多个用逗号分开，例如 `https://app.example.com,https://preview.example.com`。两个变量都应包含协议和实际非默认端口。浏览器通过 HTTPS 打开 Nubbi 时，文件域名也需 HTTPS。
3. 按[项目部署说明](../docs/deployment.md)准备后端的 `server/.env`。容器内的应用凭据由 Compose 从根 `.env` 注入。开发时若在宿主机运行 Node，另按 [server/.example.env](../server/.example.env) 填入应用的六个 `S3_*` 字段；其中 `S3_ENDPOINT` 指向宿主机发布的 S3 端口。管理员凭据仅供 RustFS 和一次性初始化容器使用。
4. 以下命令仅用于本地开发，在源码工作区根目录执行。首次下载两个官方镜像。仅运行宿主机 Node 时，可只执行到 `rustfs-init`。服务器发布使用 [GitHub Actions 制品](../docs/deployment.md)，不在服务器运行构建命令。

```sh
docker compose config -q
docker compose up -d rustfs-init
docker compose logs rustfs-init
docker compose up -d --build server
docker compose ps -a
```

初始化容器在 `/health/ready` 返回成功后创建专用桶、设置私有访问和桶级 CORS，并为应用创建仅限该桶的服务账号。首次创建时显式传入账号名称 `nubbi-files`，避免服务端拒绝空名称。它验证应用凭据后以退出码 0 结束。此后重新启动会复用卷、桶和服务账号，并重新应用策略。新建的其他应用应使用独立桶，以免初始化覆盖其桶策略或 CORS。

使用 GitHub Actions 部署时，在 production 环境中配置对应的存储 Secrets 和 Variables，供发布流程生成 Compose 配置；管理员凭据只写入部署根配置。手工部署和本地开发直接维护根 `.env`。

| 配置 | 用途 |
| --- | --- |
| `RUSTFS_BIND_ADDRESS` / `RUSTFS_PORT` | 宿主机发布地址、端口，默认 `127.0.0.1:9000`。容器内始终使用 9000。 |
| `S3_BUCKET` / `S3_REGION` | 专用桶和签名区域，默认 `nubbi-files`、`us-east-1`。 |
| `S3_CORS_ORIGINS` | 允许上传和读取的网页来源。缺省取根 `CLIENT_URL`，两者都缺省时使用 `http://localhost:5173`。 |
| `FILE_S3_SIGN_TTL_SECONDS` | 后端签名有效期，在 `server/.env` 配置，默认 900 秒。 |
| `RUSTFS_API_STALE_UPLOADS_EXPIRY` | 未完成分片从会话创建日起计算的回收阈值，默认 `168h`，RustFS 每 6 小时扫描一次。调整业务任务有效期时同步校验此值，避免回收仍可续传的会话。 |

应用账号拥有桶级 `ListBucket`（区分对象缺失和权限失败）以及 `files/*` 下读、写、删除、查询和终止分片的权限。取消和过期任务由应用回收分片；RustFS 的定时回收处理崩溃等情况遗留的未完成会话。轮换应用密钥时，使用一对新的 access key 和 secret，重新初始化并更新后端，验收成功后用管理员账号撤销旧账号。

## 对外 HTTPS

测试环境使用默认桶时，也可以通过项目自带的[站点代理](../client/nginx.conf)提供对象传输。把 `S3_PUBLIC_ENDPOINT` 设为站点来源，保留回环绑定。转发只覆盖 `/nubbi-files/files/` 下的 GET、HEAD、PUT 和 OPTIONS，浏览器访问仍需要有效的对象签名。应用的分享地址与传输地址分别到期，两者都不适合充当 Markdown 的永久引用。

在文件域名的 TLS 虚拟主机中把对象路径反代到 S3 端口。以下 Nginx 配置适用于代理位于宿主机且桶名为 `nubbi-files` 的部署。更改桶名时同步修改路径。容器内的代理若与 RustFS 共用网络，可以将上游改为 `http://rustfs:9000`。

```nginx
location ^~ /nubbi-files/files/ {
    client_max_body_size 0;
    proxy_http_version 1.1;
    proxy_request_buffering off;
    proxy_buffering off;
    proxy_set_header Host $http_host;
    proxy_pass http://127.0.0.1:9000;
}

location / {
    return 404;
}
```

保留签名中的原始 Host（含非默认端口）、路径和完整查询串。将文件上传设为流式转发，并确保前置 CDN 或网关允许单个分片的大小、超时与 PUT 请求。外部只开放文件域名所需端口；管理 API 和 9001 控制台端口均无需发布。局域网真机本地联调若直接使用 `http://<宿主机IP>:9000`，需将绑定地址设成对应网卡，并为真实网页 origin 配置 CORS。

## 验证

```sh
curl --fail http://127.0.0.1:9000/health/ready
curl -i -X OPTIONS https://files.example.com/nubbi-files/files/0000000000000000000000000000000000000000000000000000000000000000/00000000-0000-4000-8000-000000000000 \
  -H 'Origin: https://app.example.com' \
  -H 'Access-Control-Request-Method: PUT' \
  -H 'Access-Control-Request-Headers: content-type'
```

预检应返回允许的 origin 和 PUT。同一请求换成未配置的 origin，应没有允许来源的响应头。使用 Nubbi 上传大于一个分片的文件，在浏览器网络面板核实 PUT 的目标主机、状态和可读取的 `ETag`。暂停并刷新页面后续传，完成后检查预览、下载和公开分享。匿名访问去掉签名的对象 URL 应拒绝。选择一个零字节文件，确认上传被拒绝。不要将完整的预签名 URL 写入公开日志。

从本地磁盘存储升级时，先保留旧 `server_storage` 卷和数据库备份。新服务不会挂载旧卷，重建容器也不会自动复制旧文件；旧文件如需继续访问，应在切换前安排数据迁移。不要用 `docker compose down -v` 作为重启命令。

Compose 按官方多架构镜像摘要锁定 [RustFS 1.0.6](https://hub.docker.com/layers/rustfs/rustfs/1.0.6/images/sha256-c4ad0e767fbf4d56ed4ddbd33bd80b7f6de8ead6fdca0e0556c727d6d7215c14) 和 [rc v0.1.37](https://hub.docker.com/layers/rustfs/rc/v0.1.37/images/sha256-cd83258b81a177cae00f6dc2dca22f83b85c294eed40188dd1a66fa22ecf4ed8)。部署和清理行为见[官方 Docker 部署说明](https://docs.rustfs.com/en/installation/container/docker)和[未完成分片回收机制](https://github.com/rustfs/rustfs/blob/1.0.6/docs/operations/scanner-runtime-controls.md)。
