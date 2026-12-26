#!/usr/bin/env bash
set -Eeuo pipefail

# 从本次发布包加载应用镜像。GitHub 仅构建校验和真实主机共用这个入口。
revision="${1:?缺少提交号}"
directory="${2:?缺少制品目录}"
shift 2
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] && [ "$#" -gt 0 ] || exit 1

images="$(docker compose -p nubbi-deploy -f docker-compose.yml --profile meeting config --images)"
declare -A expectedIds

# 先检查全部归档，再逐个导入。元数据只用来比对，不从制品中读取执行命令或文件路径。
for service in "$@"; do
  case "$service" in
    server|turn|mcp|blog) ;;
    *) printf '未知镜像 %s\n' "$service" >&2; exit 1 ;;
  esac
  if ! grep -Eq "^nubbi-deploy-$service(:latest)?$" <<< "$images"; then
    printf '[deploy] %s 与 Compose 镜像名不匹配\n' "$service" >&2
    exit 1
  fi
  read -r sourceRevision digest imageId < "$directory/$service.meta"
  if [ "$sourceRevision" != "$revision" ] || [[ ! "$imageId" =~ ^sha256:[0-9a-f]{64}$ ]]; then
    printf '[deploy] %s 镜像提交或标识不匹配\n' "$service" >&2
    exit 1
  fi
  if [ "$(sha256sum "$directory/$service.tar" | cut -d' ' -f1)" != "$digest" ]; then
    printf '[deploy] %s 归档校验失败\n' "$service" >&2
    exit 1
  fi
  expectedIds[$service]="$imageId"
done

for service in "$@"; do
  image="nubbi-deploy-$service:latest"
  printf '[deploy] 正在导入 %s\n' "$service"
  docker image load --quiet --input "$directory/$service.tar"
  actualId="$(docker image inspect --format '{{.Id}}' "$image")"
  if [ "$actualId" != "${expectedIds[$service]}" ]; then
    printf '[deploy] %s 导入后镜像标识不一致\n' "$service" >&2
    exit 1
  fi
  printf '[deploy] %s 镜像已核验\n' "$service"
done
