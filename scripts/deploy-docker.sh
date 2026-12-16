#!/usr/bin/env bash
set -Eeuo pipefail

revision="${1:?缺少发布提交号，请通过 GitHub Actions 发布}"
APP_DIR="${APP_DIR:-$(pwd)}"
HEALTHCHECK_URL="${HEALTHCHECK_URL:-}"
application="${DEPLOY_SERVICES:?缺少要更新的应用}"

log() {
  printf '[docker-deploy] %s\n' "$*"
}

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    printf '[docker-deploy] missing command: %s\n' "$1" >&2
    exit 1
  fi
}

# 部署辅助函数只定义操作，不在加载时执行部署。
source "$(dirname "${BASH_SOURCE[0]}")/deploy-docker-support.sh"

cd "$APP_DIR"

require_command docker
require_command curl
export COMPOSE_PARALLEL_LIMIT=1
export COMPOSE_PROJECT_NAME=nubbi-deploy
export COMPOSE_FILE=docker-compose.yml

# 发布入口只消费已校验的成品。拒绝旧版脚本传入分支名或一次更新多个应用。
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || { log "发布提交号无效"; exit 1; }
case "$application" in
  client|server|mcp) ;;
  *) log "每次发布需要指定单个应用"; exit 1 ;;
esac
log "发布 $application，提交 $revision"

if [ ! -f "server/.env" ]; then
  printf '[docker-deploy] missing server/.env\n' >&2
  exit 1
fi

if [ ! -f ".env" ]; then
  printf '[docker-deploy] missing .env\n' >&2
  exit 1
fi

if has_service client && { [ ! -s client/dist/index.html ] || [ ! -s client/nginx.conf ]; }; then
  log "缺少网页成品或配置，请在 GitHub 重新打包"
  exit 1
fi

preserve_ports

if [ -f turn/.env ]; then
  export COMPOSE_PROFILES="${COMPOSE_PROFILES:+$COMPOSE_PROFILES,}meeting"
fi

# 配置文件留在服务器，后端发布时一同启动 TURN；未配置的环境保持原部署范围。
if has_service server && [ -f turn/.env ]; then
  DEPLOY_SERVICES="$DEPLOY_SERVICES turn"
fi

docker compose config --quiet
for service in turn server mcp; do
  if ! has_service "$service"; then continue; fi
  docker image inspect "nubbi-deploy-$service:latest" >/dev/null
done

if has_service turn; then
  [ -f turn/.env ] || { log "missing turn/.env; initialize TURN first"; exit 1; }
  log "validating TURN configuration before replacing application containers"
  docker compose run --rm -T --no-deps --pull never turn check
  docker compose up -d --no-build --no-deps --wait --wait-timeout 180 turn
fi

log "selected services: $DEPLOY_SERVICES"

# 在替换现有 API 容器前确认部署配置和对象存储初始化成功。
if has_service server; then
  docker compose up -d --no-build --wait --wait-timeout 180 rustfs
  docker compose run --rm -T --no-deps rustfs-init
fi

# 依赖已经单独检查。强制重新挂载发布目录，但不连带重启其他服务。
docker compose up -d --no-build --no-deps --force-recreate "$application"
HEALTHCHECK_URL="$(resolve_healthcheck_url)"
log "health checking: $HEALTHCHECK_URL"

for attempt in $(seq 1 20); do
  if curl -fsS --connect-timeout 3 --max-time 6 "$HEALTHCHECK_URL" >/dev/null; then
    break
  fi
  if [ "$attempt" = "20" ]; then
    log "health check failed after $attempt attempts"
    docker compose ps
    exit 1
  fi
  sleep 3
done

if has_service server && has_service turn; then
  verify_turn_runtime
fi

log "containers"
docker compose ps

log "done"
