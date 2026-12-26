#!/usr/bin/env bash
set -Eeuo pipefail

# 同一个镜像既用于构建验证，也用于本次发布。PR 不需要导出部署制品。
revision="$(git rev-parse HEAD)"
output="${RUNNER_TEMP:?}/runtime-images"
mkdir -p "$output"

for service in "$@"; do
  case "$service" in
    server|mcp) context=. ;;
    turn|blog) context="$service" ;;
    *) printf '未知构建目标 %s\n' "$service" >&2; exit 1 ;;
  esac
  image="nubbi-deploy-$service:latest"
  if [ -n "${BUILDX_CACHE_DIR:-}" ]; then
    cache_in="$BUILDX_CACHE_DIR/$service"
    cache_out="${RUNNER_TEMP}/buildx-cache-new/$service"
    rm -rf "$cache_out"
    mkdir -p "$BUILDX_CACHE_DIR" "$cache_out"
    cache_args=()
    if [ -d "$cache_in" ] && [ -f "$cache_in/index.json" ]; then
      cache_args+=(--cache-from "type=local,src=$cache_in")
    fi
    docker buildx build --load --platform linux/amd64 --provenance=false \
      "${cache_args[@]}" \
      --cache-to "type=local,dest=$cache_out,mode=max" \
      --file "$service/Dockerfile" --tag "$image" "$context"
    # 轮换为本次最新层缓存，防止跨次构建无限膨胀。
    rm -rf "$cache_in"
    mv "$cache_out" "$cache_in"
  else
    docker build --platform linux/amd64 --provenance=false \
      --file "$service/Dockerfile" --tag "$image" "$context"
  fi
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
