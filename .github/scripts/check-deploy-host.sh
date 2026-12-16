#!/usr/bin/env bash
set -Eeuo pipefail

# 只在 GitHub 运行器准备连接工具，服务器端只读核对发布条件。
test -n "${DEPLOY_HOST:?缺少部署主机}"
test -n "${DEPLOY_USER:?缺少部署账号}"
test -n "${DEPLOY_PORT:?缺少部署端口}"
mkdir -p ~/.ssh
if [ -n "${DEPLOY_SSH_KEY:-}" ]; then
  printf '%s\n' "$DEPLOY_SSH_KEY" > ~/.ssh/deploy_key
  chmod 600 ~/.ssh/deploy_key
elif [ -z "${DEPLOY_PASSWORD:-}" ]; then
  printf '[deploy] missing DEPLOY_SSH_KEY or DEPLOY_PASSWORD\n' >&2
  exit 1
fi
if ! ssh-keyscan -T 15 -p "$DEPLOY_PORT" "$DEPLOY_HOST" >> ~/.ssh/known_hosts; then
  printf '[deploy] 无法获取 SSH 主机密钥，请检查部署端口和访问范围。\n' >&2
  exit 1
fi

if [ ! -f "$HOME/.ssh/deploy_key" ] && ! command -v sshpass >/dev/null; then
  sudo apt-get update
  sudo apt-get install -y sshpass
fi

cat > "$RUNNER_TEMP/ssh-run" <<'SH'
#!/usr/bin/env bash
set -Eeuo pipefail
options=(-o ConnectTimeout=15 -o ServerAliveInterval=30 -o ServerAliveCountMax=3 -p "$DEPLOY_PORT")
if [ -f "$HOME/.ssh/deploy_key" ]; then
  exec ssh "${options[@]}" -i "$HOME/.ssh/deploy_key" "$DEPLOY_USER@$DEPLOY_HOST" "$@"
fi
export SSHPASS="$DEPLOY_PASSWORD"
exec sshpass -e ssh "${options[@]}" "$DEPLOY_USER@$DEPLOY_HOST" "$@"
SH

cat > "$RUNNER_TEMP/scp-run" <<'SH'
#!/usr/bin/env bash
set -Eeuo pipefail
source_path="$1"
target_path="$2"
options=(-o ConnectTimeout=15 -o ServerAliveInterval=30 -o ServerAliveCountMax=3 -P "$DEPLOY_PORT")
if [ -f "$HOME/.ssh/deploy_key" ]; then
  exec scp "${options[@]}" -i "$HOME/.ssh/deploy_key" "$source_path" "$DEPLOY_USER@$DEPLOY_HOST:$target_path"
fi
export SSHPASS="$DEPLOY_PASSWORD"
exec sshpass -e scp "${options[@]}" "$source_path" "$DEPLOY_USER@$DEPLOY_HOST:$target_path"
SH

chmod +x "$RUNNER_TEMP/ssh-run" "$RUNNER_TEMP/scp-run"

"$RUNNER_TEMP/ssh-run" 'bash -s' <<'HOST'
set -Eeuo pipefail
for name in docker curl tar sha256sum; do
  command -v "$name" >/dev/null || { printf '[host] 缺少 %s\n' "$name" >&2; exit 1; }
done
[ "$(uname -m)" = x86_64 ] || { printf '[host] 系统架构与 Linux amd64 镜像不匹配\n' >&2; exit 1; }
docker version --format '[host] Docker {{.Server.Version}}'
docker compose version
awk '/^(MemAvailable|SwapFree):/ {printf "[host] %s %.0f MiB\n", $1, $2 / 1024}' /proc/meminfo
df -Pm "$HOME" | awk 'NR==2 {printf "[host] 发布目录可用空间 %s MiB\n", $4}'
docker ps -a --filter label=com.docker.compose.project=nubbi-deploy \
  --format '[host] {{.Label "com.docker.compose.service"}} {{.Status}}'
if command -v journalctl >/dev/null; then
  # 只报告系统是否记录内存耗尽，不在公开的工作流日志输出进程信息。
  journalctl -k -b -1 --no-pager -q 2>/dev/null |
    awk 'tolower($0) ~ /out of memory: killed process/ {hits++} END {if (NR) printf "[host] 上次启动期间内核记录的内存耗尽终止次数 %d\n", hits}' || true
fi
printf '[host] 只读检查完成\n'
HOST
