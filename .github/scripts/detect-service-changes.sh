#!/usr/bin/env bash
set -Eeuo pipefail

client=false
server=false
mcp=false
lockfile_changed=false
reason="changed files"

mark_all() {
  client=true
  server=true
  mcp=true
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

if [ "${FORCE_ALL:-0}" = "1" ]; then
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

  changedPaths="$(git diff --name-only --no-renames "${diff_args[@]}")"
  while IFS= read -r path; do
    case "$path" in
      pnpm-lock.yaml) lockfile_changed=true ;;
      client/*) client=true ;;
      server/*) server=true ;;
      shared/*) client=true; server=true ;;
      turn/*|scripts/turn/*|rustfs/*) server=true ;;
      mcp/*) mcp=true ;;
      .dockerignore|docker-compose.yml|package.json|pnpm-workspace.yaml)
        mark_all
        ;;
      .github/workflows/deploy.yml|.github/actions/*|.github/scripts/*|scripts/deploy-docker*.sh)
        mark_all
        ;;
    esac
  done <<< "$changedPaths"

  if [ "$lockfile_changed" = true ] && [ "$client" = false ] && [ "$server" = false ] && [ "$mcp" = false ]; then
    reason="lockfile change without a specific service"
    mark_all
  fi
fi

any=false
if [ "$client" = "true" ] || [ "$server" = "true" ] || [ "$mcp" = "true" ]; then
  any=true
fi

{
  printf 'revision=%s\n' "$(git rev-parse HEAD)"
  printf 'client=%s\n' "$client"
  printf 'server=%s\n' "$server"
  printf 'mcp=%s\n' "$mcp"
  printf 'any=%s\n' "$any"
} >> "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"

printf '[changes] client=%s server=%s mcp=%s (%s)\n' \
  "$client" "$server" "$mcp" "$reason"

if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  {
    printf '### Service change detection\n\n'
    printf '| Service | Changed |\n'
    printf '| --- | --- |\n'
    printf '| Client | `%s` |\n' "$client"
    printf '| Server | `%s` |\n' "$server"
    printf '| MCP | `%s` |\n' "$mcp"
    printf '\nReason: %s.\n' "$reason"
  } >> "$GITHUB_STEP_SUMMARY"
fi
