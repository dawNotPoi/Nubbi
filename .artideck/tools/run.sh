set -eu
tools_dir="$PWD/.artideck/tools"
export RYUGI_DAEMON_BIN="$tools_dir/node_modules/.bin/adeck-daemon-linux-x64"
export PATH="$tools_dir/linux/node_modules/node-linux-x64/bin:$PATH"
exec node "$tools_dir/node_modules/artideck/bin/ryugi.cjs" "$@"
