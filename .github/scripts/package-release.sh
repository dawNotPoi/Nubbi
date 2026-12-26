#!/usr/bin/env bash
set -Eeuo pipefail

revision="${DEPLOY_REVISION:?缺少发布提交号}"
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] && [ "$(git rev-parse HEAD)" = "$revision" ] || exit 1
archive="${RUNNER_TEMP:?}/nubbi-release.tgz"
stage="$(mktemp -d "$RUNNER_TEMP/nubbi-release.XXXXXXXX")"

# 只列运行需要的文件。源码、开发配置、依赖目录、凭据和服务器数据均不随包分发。
files=(
  docker-compose.yml
  client/nginx.conf
  rustfs/init.sh
  scripts/deploy-docker.sh
  scripts/deploy-docker-support.sh
  scripts/deploy-docker-images.sh
)
images=()
if [ "${DEPLOY_WITH_SERVER:-}" = true ]; then images+=(server turn); fi
if [ "${DEPLOY_WITH_MCP:-}" = true ]; then images+=(mcp); fi
if [ "${DEPLOY_WITH_BLOG:-}" = true ]; then images+=(blog); fi
if [ "${DEPLOY_WITH_CLIENT:-}" = true ]; then
  files+=(client/dist)
elif [ "${#images[@]}" = 0 ]; then
  printf '[package] 未选择发布目标\n' >&2
  exit 1
fi

if [ "${#images[@]}" -gt 0 ]; then
  files+=(-C "$RUNNER_TEMP")
fi
for service in "${images[@]}"; do
  files+=("runtime-images/$service.tar" "runtime-images/$service.meta")
done
tar -czf "$archive" "${files[@]}"

# 从最终压缩包独立校验，避免仓库里的本地覆盖配置和已有镜像掩盖漏打包问题。
tar -xzf "$archive" -C "$stage"
cd "$stage"
test -s client/nginx.conf
if [ "${DEPLOY_WITH_CLIENT:-}" = true ]; then test -s client/dist/index.html; fi
mkdir -p server turn/certs
touch server/.env
export COMPOSE_PROJECT_NAME=nubbi-deploy
export COMPOSE_PROFILES=meeting
export COMPOSE_FILE=docker-compose.yml
docker compose config --format json | jq -e 'all(.services[]; has("build") | not)' >/dev/null
if [ "${#images[@]}" -gt 0 ]; then
  bash scripts/deploy-docker-images.sh "$revision" runtime-images "${images[@]}"
  trap 'docker compose down' EXIT
  docker compose up --no-start --no-build --no-deps --pull never "${images[@]}"
  for service in "${images[@]}"; do
    container="$(docker compose ps --all --quiet "$service")"
    expected="$(docker image inspect --format '{{.Id}}' "nubbi-deploy-$service:latest")"
    actual="$(docker container inspect --format '{{.State.Status}} {{.Image}}' "$container")"
    test "$actual" = "created $expected"
    printf '[verify] %s 容器已创建，镜像匹配，未启动\n' "$service"
  done
fi
digest="$(sha256sum "$archive" | cut -d' ' -f1)"
printf 'digest=%s\n' "$digest" >> "${GITHUB_OUTPUT:?}"
printf '[package] 已校验发布包，提交 %s\n' "$revision"
