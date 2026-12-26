#!/usr/bin/env bash
# 与部署入口共用变量，仅加载函数，不主动修改文件或容器。
get_env_value() {
  awk -F= -v key="$1" '
    $1 == key {
      value = substr($0, index($0, "=") + 1)
      gsub(/^[[:space:]]+|[[:space:]]+$/, "", value)
      gsub(/^"|"$/, "", value)
      print value
      exit
    }
  ' .env 2>/dev/null || true
}

set_env_value() {
  local key="$1"
  local value="$2"
  local tmp

  tmp="$(mktemp)"

  if awk -F= -v key="$key" '$1 == key { found = 1 } END { exit(found ? 0 : 1) }' .env; then
    awk -F= -v key="$key" -v value="$value" '
      $1 == key && !done {
        print key "=" value
        done = 1
        next
      }
      $1 == key {
        next
      }
      {
        print
      }
    ' .env >"$tmp"
  else
    cat .env >"$tmp"
    printf '%s=%s\n' "$key" "$value" >>"$tmp"
  fi

  mv "$tmp" .env
}

get_mapped_port() {
  local service="$1"
  local container_port="$2"
  local mapped_port
  mapped_port="$(docker compose port "$service" "$container_port" 2>/dev/null | tail -n 1 || true)"

  if [ -n "$mapped_port" ]; then
    printf '%s\n' "${mapped_port##*:}"
  fi

  return 0
}

preserve_port() {
  local env_key="$1"
  local service="$2"
  local container_port="$3"
  local default_port="$4"
  local configured_port
  configured_port="${!env_key:-$(get_env_value "$env_key" || true)}"

  if [ -n "$configured_port" ]; then
    log "using configured $env_key: $configured_port"
    return
  fi

  local mapped_port
  mapped_port="$(get_mapped_port "$service" "$container_port")"

  if [ -z "$mapped_port" ]; then
    log "$env_key is not set; using docker-compose default port $default_port"
    return
  fi

  log "preserving existing $env_key mapping: $mapped_port"
  set_env_value "$env_key" "$mapped_port"
}

preserve_ports() {
  preserve_port WEB_PORT client 80 80
  preserve_port SERVER_PORT server 4000 4000
  preserve_port SOCKET_PORT server 4040 4040
  preserve_port MCP_PORT mcp 3100 3100
}

has_service() {
  case " $DEPLOY_SERVICES " in
    *" $1 "*) return 0 ;;
    *) return 1 ;;
  esac
}

# 在候选目录中检查后端依赖，失败时不更换线上目录或停止任何容器。
# 无入参。返回 0 表示配置齐全且没有检测到其他容器占用中继端口。
verify_server_prerequisites() {
  local key value ports failed=0
  for key in RUSTFS_ACCESS_KEY RUSTFS_SECRET_KEY S3_ACCESS_KEY_ID S3_SECRET_ACCESS_KEY S3_PUBLIC_ENDPOINT; do
    value="$(get_env_value "$key")"
    if [ -z "${value//[[:space:]]/}" ] || [ "$value" = "''" ]; then
      printf '[deploy] 缺少存储配置项 %s\n' "$key" >&2
      failed=1
    fi
  done
  if [ "$failed" = 0 ] && { [ "$(get_env_value RUSTFS_ACCESS_KEY)" = "$(get_env_value S3_ACCESS_KEY_ID)" ] ||
    [ "$(get_env_value RUSTFS_SECRET_KEY)" = "$(get_env_value S3_SECRET_ACCESS_KEY)" ]; }; then
    printf '[deploy] RustFS 管理凭据与应用凭据必须独立。\n' >&2
    failed=1
  fi

  if [ -f turn/.env ]; then
    # 只核对映射到宿主机的端口。当前项目自己的 TURN 容器允许原位更新。
    ports="$(docker ps --format '{{.Label "com.docker.compose.project"}}/{{.Label "com.docker.compose.service"}} {{.Ports}}')"
    if awk '
      $1 != "nubbi-deploy/turn" {
        for (i = 2; i <= NF; i++) {
          if ($i !~ /->/) continue
          split($i, address, "->")
          sub(/^.*:/, "", address[1])
          split(address[1], range, "-")
          low = range[1] + 0
          high = range[2] ? range[2] + 0 : low
          if (low <= 3478 && high >= 3478 ||
              address[2] ~ /tcp/ && low <= 5349 && high >= 5349 ||
              address[2] ~ /udp/ && low <= 49200 && high >= 49160) conflict = 1
        }
      }
      END { exit !conflict }
    ' <<< "$ports"; then
      printf '[deploy] 其他容器正在占用 TURN 端口，保留当前服务。\n' >&2
      failed=1
    fi
  fi
  return "$failed"
}

# 联合发布时核对容器实际收到的配置。仅在容器内计算摘要，避免密钥进入参数或日志。
# 无入参。两个容器均有非空且一致的配置时返回 0，否则返回 1。
verify_turn_runtime() {
  local service fingerprint expected
  local read_config='
    test -n "${MEETING_STUN_URLS:-}" || exit 1
    test -n "${MEETING_TURN_URLS:-}" || exit 1
    test -n "${MEETING_TURN_SECRET:-}" || exit 1
    printf "%s\000%s\000%s" "$MEETING_STUN_URLS" "$MEETING_TURN_URLS" "$MEETING_TURN_SECRET" | sha256sum
  '

  expected=""
  for service in turn server; do
    if ! fingerprint="$(docker compose exec -T "$service" sh -ec "$read_config")" || [ -z "$fingerprint" ]; then
      log "无法核对 $service 容器中的会议中继配置"
      return 1
    fi
    if [ -n "$expected" ] && [ "$expected" != "$fingerprint" ]; then
      log "后端与 TURN 的会议中继配置不一致，请检查服务器 turn/.env 和容器配置"
      return 1
    fi
    expected="$fingerprint"
  done
  log "后端与 TURN 的会议中继配置一致"
}

# 进程存活无法证明目录密钥有效。首页和地图分别校验文章列表及公开索引。
verify_blog_readiness() {
  local path status
  for path in / /sitemap.xml; do
    status="$(curl -sS --connect-timeout 3 --max-time 12 -o /dev/null -w '%{http_code}' "http://127.0.0.1:3002$path")" || return 1
    if [ "$status" != 200 ]; then
      log "博客 $path 返回 HTTP $status，请检查公开笔记授权、上游与站点地址"
      return 1
    fi
    log "博客 $path 已就绪"
  done
}

resolve_healthcheck_url() {
  if has_service blog; then
    printf 'http://127.0.0.1:3002/robots.txt\n'
    return
  fi

  if [ -n "$HEALTHCHECK_URL" ]; then
    printf '%s\n' "$HEALTHCHECK_URL"
    return
  fi

  if ! has_service client && has_service mcp && ! has_service server; then
    local mcp_port
    mcp_port="${MCP_PORT:-$(get_env_value MCP_PORT || true)}"
    printf 'http://127.0.0.1:%s/health\n' "${mcp_port:-3100}"
    return
  fi

  if ! has_service client && has_service server && ! has_service mcp; then
    local server_port
    server_port="${SERVER_PORT:-$(get_env_value SERVER_PORT || true)}"
    printf 'http://127.0.0.1:%s/\n' "${server_port:-4000}"
    return
  fi

  local mapped_port
  mapped_port="$(get_mapped_port client 80)"

  if [ -n "$mapped_port" ]; then
    printf 'http://127.0.0.1:%s/\n' "$mapped_port"
    return
  fi

  local env_port
  env_port="${WEB_PORT:-$(get_env_value WEB_PORT || true)}"
  printf 'http://127.0.0.1:%s/\n' "${env_port:-80}"
}
