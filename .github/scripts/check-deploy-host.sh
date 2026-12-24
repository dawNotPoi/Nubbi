#!/usr/bin/env bash
set -Eeuo pipefail

# 在 GitHub 运行器建立可复用的 OpenSSH 长连接并只读核对发布条件，避免重复握手与安装 sshpass。
test -n "${DEPLOY_HOST:?缺少部署主机}"
test -n "${DEPLOY_USER:?缺少部署账号}"
test -n "${DEPLOY_PORT:?缺少部署端口}"

mkdir -p ~/.ssh
chmod 700 ~/.ssh

ctl="$RUNNER_TEMP/ssh-ctl"
askpass="$RUNNER_TEMP/ssh-askpass"

if [ -n "${DEPLOY_SSH_KEY:-}" ]; then
  printf '%s\n' "$DEPLOY_SSH_KEY" > ~/.ssh/deploy_key
  chmod 600 ~/.ssh/deploy_key
elif [ -n "${DEPLOY_PASSWORD:-}" ]; then
  cat > "$askpass" <<'ASK'
#!/usr/bin/env sh
printf '%s\n' "$DEPLOY_PASSWORD"
ASK
  chmod 700 "$askpass"
else
  printf '[deploy] missing DEPLOY_SSH_KEY or DEPLOY_PASSWORD\n' >&2
  exit 1
fi

# 优先扫描主流密钥类型以加速握手，若主机使用其他算法则回退默认全算法扫描。
scanned="$(ssh-keyscan -T 15 -t ed25519,rsa -p "$DEPLOY_PORT" "$DEPLOY_HOST" 2>/dev/null || true)"
if [ -z "$scanned" ]; then
  scanned="$(ssh-keyscan -T 15 -p "$DEPLOY_PORT" "$DEPLOY_HOST" 2>/dev/null || true)"
fi
if [ -z "$scanned" ]; then
  printf '[deploy] 无法获取 SSH 主机密钥，请检查部署端口和访问范围。\n' >&2
  exit 1
fi
printf '%s\n' "$scanned" >> ~/.ssh/known_hosts

cat > "$RUNNER_TEMP/ssh-close" <<'SH'
#!/usr/bin/env bash
set -euo pipefail
ctl="$RUNNER_TEMP/ssh-ctl"
if [ -S "$ctl" ]; then
  ssh -S "$ctl" -O exit -p "$DEPLOY_PORT" "$DEPLOY_USER@$DEPLOY_HOST" >/dev/null 2>&1 || true
fi
rm -f "$ctl" "$RUNNER_TEMP/ssh-askpass"
SH
chmod +x "$RUNNER_TEMP/ssh-close"

if [ "${DEPLOY_KEEP_SSH_MASTER:-0}" != "1" ]; then
  trap '"$RUNNER_TEMP/ssh-close" 2>/dev/null || true' EXIT
fi

rm -f "$ctl"
master_err="$(mktemp "$RUNNER_TEMP/ssh-master-err.XXXXXXXX")"
master_opts=(
  -o ConnectTimeout=15
  -o ServerAliveInterval=30
  -o ServerAliveCountMax=3
  -o StrictHostKeyChecking=yes
  -o ControlMaster=yes
  -o ControlPath="$ctl"
  -o ControlPersist=120
  -fN
  -p "$DEPLOY_PORT"
)

if [ -f "$HOME/.ssh/deploy_key" ]; then
  if ! ssh -o BatchMode=yes "${master_opts[@]}" -i "$HOME/.ssh/deploy_key" \
    "$DEPLOY_USER@$DEPLOY_HOST" </dev/null >/dev/null 2>"$master_err"; then
    cat "$master_err" >&2
    rm -f "$master_err"
    exit 1
  fi
else
  if ! SSH_ASKPASS="$askpass" SSH_ASKPASS_REQUIRE=force DISPLAY=none \
    ssh "${master_opts[@]}" "$DEPLOY_USER@$DEPLOY_HOST" </dev/null >/dev/null 2>"$master_err"; then
    cat "$master_err" >&2
    rm -f "$master_err"
    exit 1
  fi
fi
rm -f "$master_err"

cat > "$RUNNER_TEMP/ssh-run" <<'SH'
#!/usr/bin/env bash
set -Eeuo pipefail
exec ssh -S "$RUNNER_TEMP/ssh-ctl" -o ControlMaster=no -o ConnectTimeout=15 \
  -p "$DEPLOY_PORT" "$DEPLOY_USER@$DEPLOY_HOST" "$@"
SH

cat > "$RUNNER_TEMP/scp-run" <<'SH'
#!/usr/bin/env bash
set -Eeuo pipefail
source_path="$1"
target_path="$2"
exec scp -o "ControlPath=$RUNNER_TEMP/ssh-ctl" -o ControlMaster=no -o ConnectTimeout=15 \
  -P "$DEPLOY_PORT" "$source_path" "$DEPLOY_USER@$DEPLOY_HOST:$target_path"
SH

cat > "$RUNNER_TEMP/rsync-run" <<'SH'
#!/usr/bin/env bash
set -Eeuo pipefail
source_dir="$1"
target_dir="$2"
exec rsync -rlptzc --chmod=Du+rwx,Dgo+rx,Fu+rw,Fgo+r --delay-updates --delete-after \
  -e "ssh -S \"$RUNNER_TEMP/ssh-ctl\" -o ControlMaster=no -o ConnectTimeout=15 -p \"$DEPLOY_PORT\"" \
  "$source_dir" "$DEPLOY_USER@$DEPLOY_HOST:$target_dir"
SH

chmod +x "$RUNNER_TEMP/ssh-run" "$RUNNER_TEMP/scp-run" "$RUNNER_TEMP/rsync-run"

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
