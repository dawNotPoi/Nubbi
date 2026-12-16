#!/usr/bin/env bash
set -Eeuo pipefail

# 同一个镜像既用于构建验证，也用于本次发布。PR 不需要导出部署制品。
revision="$(git rev-parse HEAD)"
output="${RUNNER_TEMP:?}/runtime-images"
mkdir -p "$output"

for service in "$@"; do
  case "$service" in
    server|mcp) context=. ;;
    turn) context=turn ;;
    *) printf '未知构建目标 %s\n' "$service" >&2; exit 1 ;;
  esac
  image="nubbi-deploy-$service:latest"
  docker build --platform linux/amd64 --provenance=false \
    --file "$service/Dockerfile" --tag "$image" "$context"
  if [ "${GITHUB_EVENT_NAME:-}" = pull_request ]; then
    continue
  fi

  archive="$output/$service.tar"
  docker image save --output "$archive" "$image"
  digest="$(sha256sum "$archive" | cut -d' ' -f1)"
  imageId="$(docker image inspect --format '{{.Id}}' "$image")"
  printf '%s %s %s\n' "$revision" "$digest" "$imageId" > "$output/$service.meta"
  printf '[build] %s 已导出，提交 %s\n' "$service" "$revision"
done
