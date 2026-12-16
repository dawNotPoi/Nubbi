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

# 先更新 API 和依赖它的 MCP，客户端只在前置服务健康后切换。
services=()
if [ "${DEPLOY_WITH_SERVER:-}" = true ]; then services+=(server); fi
if [ "${DEPLOY_WITH_MCP:-}" = true ]; then services+=(mcp); fi
if [ "${DEPLOY_WITH_CLIENT:-}" = true ]; then services+=(client); fi
test "${#services[@]}" -gt 0

required_vars=(
  DEPLOY_HOST
  MONGO_URI
  BETTER_AUTH_SECRET
  BETTER_AUTH_URL
  CLIENT_URL
  AUTH_GITHUB_ID
  AUTH_GITHUB_SECRET
  AUTH_GOOGLE_ID
  AUTH_GOOGLE_SECRET
  EMAIL_USER
  EMAIL_PASS
)

for name in "${required_vars[@]}"; do
  if [ -z "${!name:-}" ]; then
    printf '[deploy] missing required env: %s\n' "$name" >&2
    exit 1
  fi
done

node .github/scripts/render-deploy-env.cjs
bash .github/scripts/check-deploy-host.sh

"$RUNNER_TEMP/ssh-run" \
  "umask 077 && rm -rf ~/nubbi-deploy.next && mkdir -p ~/nubbi-deploy.next/server"

"$RUNNER_TEMP/scp-run" \
  "$archive" \
  "~/nubbi-release.tgz"

"$RUNNER_TEMP/scp-run" \
  "$RUNNER_TEMP/nubbi.root.env" \
  "~/nubbi-deploy.next/.env.generated"

"$RUNNER_TEMP/scp-run" \
  "$RUNNER_TEMP/nubbi.server.env" \
  "~/nubbi-deploy.next/server/.env"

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
  cp -f ~/nubbi-deploy/.env ~/nubbi-deploy.next/.env
fi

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

for key in WEB_PORT SERVER_PORT SOCKET_PORT MCP_PORT MCP_BIND_ADDRESS MCP_ALLOWED_HOSTS MCP_ALLOWED_ORIGINS \
  RUSTFS_ACCESS_KEY RUSTFS_SECRET_KEY S3_ACCESS_KEY_ID S3_SECRET_ACCESS_KEY S3_PUBLIC_ENDPOINT \
  S3_REGION S3_BUCKET S3_CORS_ORIGINS RUSTFS_BIND_ADDRESS RUSTFS_PORT RUSTFS_API_STALE_UPLOADS_EXPIRY; do
  preserve_env_value "$key"
done

mv .env.generated .env

images=()
for service in "$@"; do
  case "$service" in
    server)
      source scripts/deploy-docker-support.sh
      verify_server_prerequisites
      images+=(server turn)
      ;;
    mcp) images+=(mcp) ;;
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
