#!/usr/bin/env bash
set -Eeuo pipefail

BRANCH="${1:-${DEPLOY_BRANCH:-master}}"
APP_DIR="${APP_DIR:-$(pwd)}"
HEALTHCHECK_URL="${HEALTHCHECK_URL:-}"
DEPLOY_SERVICES="${DEPLOY_SERVICES:-client server mcp}"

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
export COMPOSE_PARALLEL_LIMIT="${COMPOSE_PARALLEL_LIMIT:-1}"
if [ "${DEPLOY_PREBUILT:-0}" = 1 ]; then
  # GitHub 发布一次只更新一个应用，确保健康检查对应本次切换的服务。
  case "$DEPLOY_SERVICES" in
    client|server|mcp) ;;
    *) log "预构建发布需要指定单个应用"; exit 1 ;;
  esac
  require_command curl
  export COMPOSE_PROJECT_NAME=nubbi-deploy
fi

log "deploying branch: $BRANCH"
if [ "${SKIP_GIT_UPDATE:-0}" = "1" ]; then
  log "skipping git update"
else
  require_command git
  git fetch origin "$BRANCH"
  git checkout "$BRANCH"
  git pull --ff-only origin "$BRANCH"
fi

if [ ! -f "server/.env" ]; then
  printf '[docker-deploy] missing server/.env\n' >&2
  exit 1
fi

if [ ! -f ".env" ]; then
  printf '[docker-deploy] missing .env\n' >&2
  exit 1
fi

if has_service client && [ ! -f "client/dist/index.html" ]; then
  printf '[docker-deploy] missing client/dist/index.html\n' >&2
  printf '[docker-deploy] build the client before deploying\n' >&2
  exit 1
fi

preserve_ports

if [ -f turn/.env ]; then
  export COMPOSE_PROFILES="${COMPOSE_PROFILES:+$COMPOSE_PROFILES,}meeting"
fi

# 配置文件留在服务器，后端发布时一同启动 TURN；未配置的环境保持原部署范围。
if has_service server && [ -f turn/.env ] && ! has_service turn; then
  DEPLOY_SERVICES="$DEPLOY_SERVICES turn"
fi

docker compose config --quiet
for service in turn server mcp; do
  if ! has_service "$service"; then continue; fi
  if [ "${DEPLOY_PREBUILT:-0}" = 1 ]; then
    # 找不到已导入的镜像就停止，避免小规格主机临时安装依赖或构建。
    docker image inspect "nubbi-deploy-$service:latest" >/dev/null
  else
    docker compose build "$service"
  fi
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

if [ "${DEPLOY_PREBUILT:-0}" = 1 ]; then
  # 依赖已经单独检查。强制重新挂载发布目录，但不连带重启其他服务。
  docker compose up -d --no-build --no-deps --force-recreate "${DEPLOY_SERVICES%% *}"
else
  # 手动源码部署仍由 Compose 解析未显式指定的依赖。
  runtime_services="${DEPLOY_SERVICES//turn/}"
  if [ -n "${runtime_services// /}" ]; then
    docker compose stop $runtime_services || true
    docker compose rm -f $runtime_services || true
  fi
  docker compose up -d --no-build --remove-orphans $DEPLOY_SERVICES
fi

if command -v curl >/dev/null 2>&1; then
  HEALTHCHECK_URL="$(resolve_healthcheck_url)"
  log "health checking: $HEALTHCHECK_URL"

  for attempt in $(seq 1 20); do
    if curl -fsS --connect-timeout 3 --max-time 6 "$HEALTHCHECK_URL" >/dev/null; then
      break
    fi

    if [ "$attempt" = "20" ]; then
      log "health check failed after $attempt attempts"
      if [ "${DEPLOY_PREBUILT:-0}" = 1 ]; then
        docker compose ps
      else
        print_diagnostics
      fi
      exit 1
    fi

    sleep 3
  done
fi

if has_service server && has_service turn; then
  verify_turn_runtime
fi

log "containers"
docker compose ps

log "done"
