#!/usr/bin/env bash
set -Eeuo pipefail

client=false
server=false
mcp=false
blog=false
lockfile_changed=false
reason="changed files"

mark_workspace() {
  client=true
  server=true
  mcp=true
}

mark_all() {
  mark_workspace
  blog=true
}

is_zero_sha() {
  case "$1" in
    ""|0000000000000000000000000000000000000000) return 0 ;;
    *) return 1 ;;
  esac
}

# 推送前的提交可能尚未上线。沿用上一次成功的自动发布记录，覆盖被跳过、取消或失败的推送。
if [ "${EVENT_NAME:-}" = push ] && [ "${GITHUB_REF:-}" = refs/heads/deploy ]; then
  BASE_SHA="$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/deploy.yml/runs?branch=deploy&event=push&status=success&per_page=1" \
    --jq '.workflow_runs[0].head_sha // empty')"
  if [ -n "$BASE_SHA" ] && ! git cat-file -e "$BASE_SHA^{commit}" 2>/dev/null; then
    BASE_SHA=""
  fi
fi

if [ "${DEPLOY_SERVICE_SCOPE:-all}" = blog ] && [ "${EVENT_NAME:-}" = workflow_dispatch ]; then
  reason="manual blog deployment"
  blog=true
elif [ "${DEPLOY_SERVICE_SCOPE:-all}" != all ]; then
  printf '[changes] 无效的发布范围，只允许手动指定 blog\n' >&2
  exit 1
elif [ "${FORCE_ALL:-0}" = "1" ]; then
  reason="manual run"
  mark_all
elif is_zero_sha "${BASE_SHA:-}" || is_zero_sha "${HEAD_SHA:-}"; then
  reason="missing comparison commit"
  mark_all
else
  if [ "${EVENT_NAME:-}" = "pull_request" ]; then
    diff_args=("${BASE_SHA}...${HEAD_SHA}")
  else
    diff_args=("${BASE_SHA}" "${HEAD_SHA}")
  fi

  # 中文文件名默认会被 Git 整行加引号，导致服务目录前缀无法匹配。
  changedPaths="$(git -c core.quotepath=false diff --name-only --no-renames "${diff_args[@]}")"
  if [ "${EVENT_NAME:-}" != pull_request ]; then
    # 健康检查失败时容器可能已经被替换。即使后续提交完全回退，也要重新发布这些服务。
    touchedPaths="$(git -c core.quotepath=false log --name-only --pretty=format: --no-renames \
      --diff-merges=first-parent "${BASE_SHA}..${HEAD_SHA}")"
    changedPaths="$(printf '%s\n' "$changedPaths" "$touchedPaths" | sed '/^$/d' | sort -u)"
  fi
  while IFS= read -r path; do
    case "$path" in
      pnpm-lock.yaml) lockfile_changed=true ;;
      client/*) client=true ;;
      server/*) server=true ;;
      shared/*) client=true; server=true ;;
      turn/*|scripts/turn/*|rustfs/*) server=true ;;
      mcp/*) mcp=true ;;
      blog/*) blog=true ;;
      .dockerignore|package.json|pnpm-workspace.yaml) mark_workspace ;;
      docker-compose.yml)
        mark_all
        ;;
      .github/workflows/deploy.yml|.github/actions/*|.github/scripts/*|scripts/deploy-docker*.sh)
        mark_all
        ;;
    esac
  done <<< "$changedPaths"

  if [ "$lockfile_changed" = true ] && [ "$client" = false ] && [ "$server" = false ] && [ "$mcp" = false ]; then
    reason="lockfile change without a specific service"
    mark_workspace
  fi
fi

workspace=false
if [ "$client" = "true" ] || [ "$server" = "true" ] || [ "$mcp" = "true" ]; then
  workspace=true
fi
any="$workspace"
if [ "$blog" = true ]; then any=true; fi

{
  printf 'revision=%s\n' "$(git rev-parse HEAD)"
  printf 'client=%s\n' "$client"
  printf 'server=%s\n' "$server"
  printf 'mcp=%s\n' "$mcp"
  printf 'blog=%s\n' "$blog"
  printf 'workspace=%s\n' "$workspace"
  printf 'any=%s\n' "$any"
} >> "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"

printf '[changes] client=%s server=%s mcp=%s blog=%s (%s)\n' \
  "$client" "$server" "$mcp" "$blog" "$reason"

if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  {
    printf '### Service change detection\n\n'
    printf '| Service | Changed |\n'
    printf '| --- | --- |\n'
    printf '| Client | `%s` |\n' "$client"
    printf '| Server | `%s` |\n' "$server"
    printf '| MCP | `%s` |\n' "$mcp"
    printf '| Blog | `%s` |\n' "$blog"
    printf '\nReason: %s.\n' "$reason"
  } >> "$GITHUB_STEP_SUMMARY"
fi
