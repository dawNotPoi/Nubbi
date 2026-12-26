#!/usr/bin/env bash
set -Eeuo pipefail

test -n "${DEPLOY_HOST:-}"
[[ "${DEPLOY_REVISION:-}" =~ ^[0-9a-f]{40}$ ]] && [ "$(git rev-parse HEAD)" = "$DEPLOY_REVISION" ] || exit 1
[[ "${DEPLOY_DIGEST:-}" =~ ^[0-9a-f]{64}$ ]] || exit 1
archive="${RUNNER_TEMP:?}/nubbi-release.tgz"
if [ "$(sha256sum "$archive" | cut -d' ' -f1)" != "$DEPLOY_DIGEST" ]; then
  printf '[deploy] 下载的发布包与已验证的制品不一致\n' >&2
  exit 1
fi

# 先更新 API，再依次更新 MCP 和博客，前置服务就绪后才切换客户端。
services=()
if [ "${DEPLOY_WITH_SERVER:-}" = true ]; then services+=(server); fi
if [ "${DEPLOY_WITH_MCP:-}" = true ]; then services+=(mcp); fi
if [ "${DEPLOY_WITH_BLOG:-}" = true ]; then services+=(blog); fi
if [ "${DEPLOY_WITH_CLIENT:-}" = true ]; then services+=(client); fi
test "${#services[@]}" -gt 0

if [ "${DEPLOY_WITH_BLOG:-}" = true ]; then
  # 在 SSH 预检前拒绝空白密钥，并避免后续子进程继承博客凭据。
  node .github/scripts/render-deploy-env.cjs blog
fi
unset BLOG_NUBBI_API_KEY

if [ "${services[*]}" != blog ]; then
  required_vars=(
    MONGO_URI BETTER_AUTH_SECRET BETTER_AUTH_URL CLIENT_URL
    AUTH_GITHUB_ID AUTH_GITHUB_SECRET AUTH_GOOGLE_ID AUTH_GOOGLE_SECRET
    EMAIL_USER EMAIL_PASS
  )
  for name in "${required_vars[@]}"; do
    if [ -z "${!name:-}" ]; then
      printf '[deploy] missing required env: %s\n' "$name" >&2
      exit 1
    fi
  done
  node .github/scripts/render-deploy-env.cjs
fi

export DEPLOY_KEEP_SSH_MASTER=1
trap '"$RUNNER_TEMP/ssh-close" 2>/dev/null || true' EXIT
bash .github/scripts/check-deploy-host.sh

# 仅更新前端且线上容器与配置一致时，走 rsync 增量同步 + 原挂载目录更新，免传整包且免重建 Nginx 容器。
if [ "${#services[@]}" -eq 1 ] && [ "${services[0]}" = client ] && command -v rsync >/dev/null 2>&1; then
  compose_sha="$(sha256sum docker-compose.yml | cut -d' ' -f1)"
  nginx_sha="$(sha256sum client/nginx.conf | cut -d' ' -f1)"
  index_sha="$(sha256sum client/dist/index.html | cut -d' ' -f1)"
  probe="$("$RUNNER_TEMP/ssh-run" \
    "bash -s -- '$compose_sha' '$nginx_sha' '${WEB_PORT:-}'" <<'PROBE'
set -Eeuo pipefail
expected_compose="$1"
expected_nginx="$2"
expected_web_port="$3"

if ! command -v rsync >/dev/null 2>&1; then
  printf 'FALLBACK:服务器未安装 rsync\n'
  exit 0
fi
if [ ! -d ~/nubbi-deploy/client/dist ] || [ ! -f ~/nubbi-deploy/docker-compose.yml ] || [ ! -f ~/nubbi-deploy/client/nginx.conf ]; then
  printf 'FALLBACK:首次部署或目录不完整\n'
  exit 0
fi
if [ "$(sha256sum ~/nubbi-deploy/docker-compose.yml | cut -d' ' -f1)" != "$expected_compose" ]; then
  printf 'FALLBACK:docker-compose.yml 有变更\n'
  exit 0
fi
if [ "$(sha256sum ~/nubbi-deploy/client/nginx.conf | cut -d' ' -f1)" != "$expected_nginx" ]; then
  printf 'FALLBACK:client/nginx.conf 有变更\n'
  exit 0
fi
if [ -n "$expected_web_port" ]; then
  current_web_port=""
  if [ -f ~/nubbi-deploy/.env ]; then
    current_web_port="$(awk -F= '$1 == "WEB_PORT" { value = substr($0, index($0, "=") + 1); gsub(/^[[:space:]]+|[[:space:]]+$/, "", value); gsub(/^"|"$/, "", value); print value; exit }' ~/nubbi-deploy/.env)"
  fi
  if [ "$current_web_port" != "$expected_web_port" ]; then
    printf 'FALLBACK:WEB_PORT 有变更\n'
    exit 0
  fi
fi

cd ~/nubbi-deploy
export COMPOSE_PROJECT_NAME=nubbi-deploy
export COMPOSE_FILE=docker-compose.yml
if ! docker compose ps --status running --services 2>/dev/null | grep -qx client; then
  printf 'FALLBACK:client 容器未在运行\n'
  exit 0
fi

# 使用硬链接留存上一版静态资源快照，rsync 默认临时文件重命名不会破坏旧快照。
rm -rf ~/nubbi-deploy.prev/client/dist
mkdir -p ~/nubbi-deploy.prev/client
cp -al ~/nubbi-deploy/client/dist ~/nubbi-deploy.prev/client/dist
printf 'FAST_PATH_READY\n'
PROBE
)"
  if [ "$probe" = "FAST_PATH_READY" ]; then
    printf '[deploy] 命中纯前端快速通道，增量同步 client/dist（提交 %s）\n' "$DEPLOY_REVISION"
    "$RUNNER_TEMP/rsync-run" "client/dist/" "nubbi-deploy/client/dist/"
    "$RUNNER_TEMP/ssh-run" "bash -s -- '$index_sha'" <<'VERIFY'
set -Eeuo pipefail
expected_index="$1"
actual_index="$(sha256sum ~/nubbi-deploy/client/dist/index.html | cut -d' ' -f1)"
if [ "$actual_index" != "$expected_index" ]; then
  printf '[deploy] 同步后的 index.html 摘要不匹配\n' >&2
  exit 1
fi
cd ~/nubbi-deploy
export COMPOSE_PROJECT_NAME=nubbi-deploy
export COMPOSE_FILE=docker-compose.yml
mapped="$(docker compose port client 80 2>/dev/null | tail -n 1 || true)"
port="${mapped##*:}"
port="${port:-80}"
url="http://127.0.0.1:${port}/"
printf '[deploy] 健康检查：%s\n' "$url"
for attempt in 1 2 3; do
  if curl -fsS --connect-timeout 3 --max-time 6 "$url" >/dev/null; then
    printf '[deploy] 前端快速通道发布完成\n'
    exit 0
  fi
  sleep 1
done
printf '[deploy] 前端快速通道健康检查失败\n' >&2
exit 1
VERIFY
    exit 0
  fi
  printf '[deploy] 走全量发布路径（%s）\n' "${probe#FALLBACK:}"
fi

"$RUNNER_TEMP/ssh-run" \
  "umask 077 && rm -rf ~/nubbi-deploy.next && mkdir -p ~/nubbi-deploy.next/server ~/nubbi-deploy.next/blog"

"$RUNNER_TEMP/scp-run" \
  "$archive" \
  "~/nubbi-release.tgz"

if [ "${services[*]}" != blog ]; then
  "$RUNNER_TEMP/scp-run" "$RUNNER_TEMP/nubbi.root.env" "~/nubbi-deploy.next/.env.generated"
  "$RUNNER_TEMP/scp-run" "$RUNNER_TEMP/nubbi.server.env" "~/nubbi-deploy.next/server/.env"
fi
if [ "${DEPLOY_WITH_BLOG:-}" = true ]; then
  "$RUNNER_TEMP/scp-run" "$RUNNER_TEMP/nubbi.blog.env" "~/nubbi-deploy.next/blog/.env"
fi

"$RUNNER_TEMP/ssh-run" \
  "bash -s -- $DEPLOY_REVISION $DEPLOY_DIGEST ${services[*]}" <<'REMOTE'
set -Eeuo pipefail
revision="$1"
digest="$2"
shift 2
export COMPOSE_PROJECT_NAME=nubbi-deploy
export COMPOSE_PARALLEL_LIMIT=1
export COMPOSE_FILE=docker-compose.yml

if [ "$(sha256sum ~/nubbi-release.tgz | cut -d' ' -f1)" != "$digest" ]; then
  printf '[deploy] 上传后的发布包摘要不匹配，保留当前服务。\n' >&2
  exit 1
fi
tar -xzf ~/nubbi-release.tgz -C ~/nubbi-deploy.next
rm -f ~/nubbi-release.tgz

if [ -f ~/nubbi-deploy/.env ]; then
  cp -p ~/nubbi-deploy/.env ~/nubbi-deploy.next/.env
fi
if [ "$*" = blog ]; then
  if [ -f ~/nubbi-deploy/server/.env ]; then
    cp -p ~/nubbi-deploy/server/.env ~/nubbi-deploy.next/server/.env
  else
    # Compose 解析整份配置时要求此路径存在，即使只创建博客容器。
    install -m 0600 /dev/null ~/nubbi-deploy.next/server/.env
  fi
fi
case " $* " in
  *" blog "*)
    test -s ~/nubbi-deploy.next/blog/.env
    chmod 0600 ~/nubbi-deploy.next/blog/.env
    ;;
  *)
    if [ -f ~/nubbi-deploy/blog/.env ]; then
      install -m 0600 ~/nubbi-deploy/blog/.env ~/nubbi-deploy.next/blog/.env
    fi
    ;;
esac

# TURN 配置与私钥不随发布包分发，目录切换时只保留服务器现有内容。
mkdir -p ~/nubbi-deploy.next/turn/certs
if [ -f ~/nubbi-deploy/turn/.env ]; then
  install -m 0600 ~/nubbi-deploy/turn/.env ~/nubbi-deploy.next/turn/.env
  if ! cmp -s ~/nubbi-deploy/turn/.env ~/nubbi-deploy.next/turn/.env; then
    printf '[deploy] TURN 配置复制校验失败，保留当前发布目录。\n' >&2
    exit 1
  fi
fi
if [ -d ~/nubbi-deploy/turn/certs ]; then
  cp -aL ~/nubbi-deploy/turn/certs/. ~/nubbi-deploy.next/turn/certs/
fi

cd ~/nubbi-deploy.next

preserve_env_value() {
  key="$1"

  if [ ! -f .env ] || grep -q "^${key}=" .env.generated; then
    return
  fi

  existing_value="$(awk -F= -v key="$key" '$1 == key { print; exit }' .env)"

  if [ -n "$existing_value" ]; then
    printf '%s\n' "$existing_value" >> .env.generated
  fi
}

if [ "$*" != blog ]; then
  for key in WEB_PORT SERVER_PORT SOCKET_PORT MCP_PORT MCP_BIND_ADDRESS MCP_ALLOWED_HOSTS MCP_ALLOWED_ORIGINS \
    RUSTFS_ACCESS_KEY RUSTFS_SECRET_KEY S3_ACCESS_KEY_ID S3_SECRET_ACCESS_KEY S3_PUBLIC_ENDPOINT \
    S3_REGION S3_BUCKET S3_CORS_ORIGINS RUSTFS_BIND_ADDRESS RUSTFS_PORT RUSTFS_API_STALE_UPLOADS_EXPIRY; do
    preserve_env_value "$key"
  done
  mv .env.generated .env
fi

images=()
for service in "$@"; do
  case "$service" in
    server)
      source scripts/deploy-docker-support.sh
      verify_server_prerequisites
      images+=(server turn)
      ;;
    mcp|blog) images+=("$service") ;;
    client)
      test -s client/dist/index.html
      test -s client/nginx.conf
      ;;
    *) exit 1 ;;
  esac
done

docker compose config --quiet
if [ "${#images[@]}" -gt 0 ]; then
  bash scripts/deploy-docker-images.sh "$revision" runtime-images "${images[@]}"
fi
rm -rf -- ~/nubbi-deploy.next/runtime-images

# 容器跟随挂载的文件和目录。先备份，再把原件随当前版本保留，避免下次清理旧版本时删掉线上文件。
mkdir -p client
clientPaths=(client/dist client/nginx.conf)
boundPaths=()
for path in "${clientPaths[@]}"; do
  if [ ! -e ~/nubbi-deploy/"$path" ]; then continue; fi
  boundPaths+=("$path")
  if [ -e "$path" ]; then mv "$path" "$path.next"; fi
  cp -a ~/nubbi-deploy/"$path" "$path.backup"
done
if [ -d ~/nubbi-deploy/turn/certs ]; then
  boundPaths+=(turn/certs)
  mv turn/certs turn/certs.backup
fi

cd ~
rm -rf ~/nubbi-deploy.prev
if [ -d ~/nubbi-deploy ]; then
  mv ~/nubbi-deploy ~/nubbi-deploy.prev
fi
mv ~/nubbi-deploy.next ~/nubbi-deploy
cd ~/nubbi-deploy
for path in "${boundPaths[@]}"; do
  mv ~/nubbi-deploy.prev/"$path" "$path"
  mv "$path.backup" ~/nubbi-deploy.prev/"$path"
done

# 隔离标准输入，避免 Compose 的交互命令读走 SSH 传入的后续脚本。
for service in "$@"; do
  printf '[deploy] 开始发布 %s\n' "$service"
  if [ "$service" = client ]; then
    # 前置服务全部健康后才切换网页，避免中途失败后重启 Nginx 读到未发布的版本。
    for path in "${clientPaths[@]}"; do
      if [ ! -e "$path.next" ]; then continue; fi
      mv "$path" "$path.previous"
      mv "$path.next" "$path"
    done
  fi
  DEPLOY_SERVICES="$service" bash scripts/deploy-docker.sh "$revision" </dev/null
done
rm -rf -- client/dist.previous client/nginx.conf.previous client/nginx.conf.next
REMOTE
