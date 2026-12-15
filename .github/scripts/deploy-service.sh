#!/usr/bin/env bash
set -Eeuo pipefail

test -n "${DEPLOY_HOST:-}"
[[ "${DEPLOY_REVISION:-}" =~ ^[0-9a-f]{40}$ ]] && [ "$(git rev-parse HEAD)" = "$DEPLOY_REVISION" ] || exit 1

# 先更新 API 和依赖它的 MCP，客户端只在前置服务健康后切换。
services=()
if [ "${DEPLOY_WITH_SERVER:-}" = true ]; then services+=(server); fi
if [ "${DEPLOY_WITH_MCP:-}" = true ]; then services+=(mcp); fi
if [ "${DEPLOY_WITH_CLIENT:-}" = true ]; then
  test -s client/dist/index.html
  test -s client/nginx.conf
  services+=(client)
fi
test "${#services[@]}" -gt 0

mkdir -p ~/.ssh
if [ -n "${DEPLOY_SSH_KEY:-}" ]; then
  printf '%s\n' "$DEPLOY_SSH_KEY" > ~/.ssh/deploy_key
  chmod 600 ~/.ssh/deploy_key
elif [ -z "${DEPLOY_PASSWORD:-}" ]; then
  printf '[deploy] missing DEPLOY_SSH_KEY or DEPLOY_PASSWORD\n' >&2
  exit 1
fi
ssh-keyscan -T 15 -p "$DEPLOY_PORT" "$DEPLOY_HOST" >> ~/.ssh/known_hosts

if [ ! -f "$HOME/.ssh/deploy_key" ] && ! command -v sshpass >/dev/null; then
  sudo apt-get update
  sudo apt-get install -y sshpass
fi

cat > "$RUNNER_TEMP/ssh-run" <<'SH'
#!/usr/bin/env bash
set -Eeuo pipefail
options=(-o ConnectTimeout=15 -o ServerAliveInterval=30 -o ServerAliveCountMax=3 -p "$DEPLOY_PORT")
if [ -f "$HOME/.ssh/deploy_key" ]; then
  exec ssh "${options[@]}" -i "$HOME/.ssh/deploy_key" "$DEPLOY_USER@$DEPLOY_HOST" "$@"
fi
export SSHPASS="$DEPLOY_PASSWORD"
exec sshpass -e ssh "${options[@]}" "$DEPLOY_USER@$DEPLOY_HOST" "$@"
SH

cat > "$RUNNER_TEMP/scp-run" <<'SH'
#!/usr/bin/env bash
set -Eeuo pipefail
source_path="$1"
target_path="$2"
options=(-o ConnectTimeout=15 -o ServerAliveInterval=30 -o ServerAliveCountMax=3 -P "$DEPLOY_PORT")
if [ -f "$HOME/.ssh/deploy_key" ]; then
  exec scp "${options[@]}" -i "$HOME/.ssh/deploy_key" "$source_path" "$DEPLOY_USER@$DEPLOY_HOST:$target_path"
fi
export SSHPASS="$DEPLOY_PASSWORD"
exec sshpass -e scp "${options[@]}" "$source_path" "$DEPLOY_USER@$DEPLOY_HOST:$target_path"
SH

chmod +x "$RUNNER_TEMP/ssh-run" "$RUNNER_TEMP/scp-run"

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

mkdir -p "$RUNNER_TEMP/runtime-images"
tar \
  --exclude='.git' \
  --exclude='./docs' \
  --exclude='./.agent' \
  --exclude='./.nubbi-tools' \
  --exclude='./nubbi-blog' \
  --exclude='./.env' \
  --exclude='./server/.env' \
  --exclude='turn/.env' \
  --exclude='turn/certs' \
  --exclude='.tmp' \
  --exclude='client/node_modules' \
  --exclude='server/node_modules' \
  --exclude='mcp/node_modules' \
  --exclude='mcp/dist' \
  --exclude='server/storage' \
  --exclude='.pnpm-store' \
  --exclude='*.log' \
  -czf "$RUNNER_TEMP/nubbi-release.tgz" . -C "$RUNNER_TEMP" runtime-images

"$RUNNER_TEMP/ssh-run" \
  "rm -rf ~/nubbi-deploy.next && mkdir -p ~/nubbi-deploy.next/server"

"$RUNNER_TEMP/scp-run" \
  "$RUNNER_TEMP/nubbi-release.tgz" \
  "~/nubbi-release.tgz"

"$RUNNER_TEMP/scp-run" \
  "$RUNNER_TEMP/nubbi.root.env" \
  "~/nubbi-deploy.next/.env.generated"

"$RUNNER_TEMP/scp-run" \
  "$RUNNER_TEMP/nubbi.server.env" \
  "~/nubbi-deploy.next/server/.env"

"$RUNNER_TEMP/ssh-run" \
  "bash -s -- $DEPLOY_REVISION ${services[*]}" <<'REMOTE'
set -Eeuo pipefail
revision="$1"
shift
export COMPOSE_PROJECT_NAME=nubbi-deploy
export COMPOSE_PARALLEL_LIMIT=1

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
  SKIP_GIT_UPDATE=1 DEPLOY_PREBUILT=1 DEPLOY_SERVICES="$service" \
    bash scripts/deploy-docker.sh "$revision" </dev/null
done
rm -rf -- client/dist.previous client/nginx.conf.previous client/nginx.conf.next
REMOTE
