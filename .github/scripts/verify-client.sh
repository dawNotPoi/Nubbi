#!/usr/bin/env bash
set -Eeuo pipefail

# 并行执行客户端缓存 ESLint、增量 TypeScript 类型校验与生产构建，减少串行等待并补齐 CI 类型检查。
log_dir="$(mktemp -d "${RUNNER_TEMP:-/tmp}/client-verify.XXXXXXXX")"
trap 'rm -rf "$log_dir"' EXIT

run_check() {
  local name="$1"
  shift
  if "$@" >"$log_dir/$name.log" 2>&1; then
    return 0
  fi
  return 1
}

run_check lint pnpm --filter nubbi-client exec eslint . --cache --cache-location .eslintcache &
pid_lint=$!

run_check typecheck pnpm --filter nubbi-client exec tsc --noEmit -p tsconfig.app.json --incremental --tsBuildInfoFile .tsbuildinfo &
pid_tsc=$!

run_check build pnpm --filter nubbi-client build &
pid_build=$!

failed=0
for pair in "lint:$pid_lint" "typecheck:$pid_tsc" "build:$pid_build"; do
  name="${pair%%:*}"
  pid="${pair##*:}"
  if wait "$pid"; then
    printf '::group::[client:%s] 通过\n' "$name"
    cat "$log_dir/$name.log"
    printf '::endgroup::\n'
  else
    printf '[client:%s] 失败：\n' "$name" >&2
    cat "$log_dir/$name.log" >&2
    failed=1
  fi
done

exit "$failed"
