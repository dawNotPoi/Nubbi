"""从项目入口加载工作流。只为启动的 Codex 进程附加本地 MCP 配置。"""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from urllib.parse import urlsplit

if sys.version_info < (3, 11):
    raise SystemExit("工作流需要 Python 3.11 或更新版本。")

from installer import CATALOG, HERE, HOME, ROOT, browser_cli, install, npm_entry, receipt


def _codex() -> Path:
    """在 Windows 上直接调用原生命令，避免把用户参数和 TOML 交给命令解释器。"""
    binary = shutil.which("codex.exe" if os.name == "nt" else "codex")
    if binary:
        return Path(binary)
    wrapper = shutil.which("codex.cmd")
    if wrapper:
        packages = Path(wrapper).parent / "node_modules/@openai/codex/node_modules/@openai"
        for path in packages.glob("codex-win32-*/vendor/*/bin/codex.exe"):
            return path
    raise RuntimeError("未找到本机 Codex CLI。")


def services() -> dict:
    """只提取服务所有权和是否为默认浏览器启动命令，不保存凭据或原始配置。
    @returns 现有工具标识到服务名、是否启用和默认浏览器标记的映射。
    """
    result = subprocess.run([_codex(), "mcp", "list", "--json"], cwd=ROOT,
                            capture_output=True, timeout=25, check=True)
    found = {}
    for row in json.loads(result.stdout):
        name = row["name"]
        transport = row.get("transport") or {}
        args = transport.get("args") or []
        host = urlsplit(transport.get("url") or "").hostname
        for key, spec in CATALOG.items():
            if spec["kind"] == "skill":
                continue
            package = "@upstash/context7-mcp" if key == "context7" else spec.get("package")
            same_package = package and any(a == package or a.startswith(package + "@") for a in args)
            same_host = host and host == urlsplit(spec.get("url", "")).hostname
            aliases = {key, "nubbi_" + key, spec.get("bin"), package}
            if name not in aliases and not same_package and not same_host:
                continue
            standard = (name == key == "playwright" and transport.get("command") in ("npx", "npx.cmd")
                        and args == ["-y", "@playwright/mcp@latest"] and not transport.get("env")
                        and not transport.get("env_vars") and not transport.get("cwd"))
            found[key] = (name, row.get("enabled", True), standard)
    return found


def _options(key: str, spec: dict) -> dict | None:
    """根据已安装文件选择入口。缺包、缺连接串时不启动相应服务。"""
    if spec["kind"] == "remote":
        return {"url": spec["url"]}
    if key == "mongo" and not os.environ.get("MDB_MCP_CONNECTION_STRING"):
        return None
    node = shutil.which("node")
    if not node:
        raise RuntimeError("缺少 Node.js。")
    if spec["kind"] == "source":
        args = [str(HERE / "runtime.mjs"), key]
    elif key == "playwright" and (cli := browser_cli()):
        args = [str(cli), "mcp", *spec["args"]]
    elif (HOME / key).is_dir():
        args = [str(npm_entry(HOME / key, spec)), *spec["args"]]
    else:
        return None
    options = {"command": node, "args": args, "startup_timeout_sec": 45}
    if key == "eslint":
        options["cwd"] = str(ROOT / "client")
    if key == "mongo":
        options["env_vars"] = ["MDB_MCP_CONNECTION_STRING"]
    if key == "playwright":
        options["disabled_tools"] = ["browser_run_code_unsafe"]
    return options


def configuration(existing: dict) -> tuple[dict, dict]:
    """已有服务保留名称与用户设置。本地浏览器仅替换默认在线命令，作用域限于当前进程。
    @param existing 由本地 CLI 识别的服务信息。
    @returns 要补充的服务配置和各工具状态。
    """
    additions, status = {}, {}
    for key, spec in CATALOG.items():
        if spec["kind"] == "skill":
            status[key] = "本地参考"
            continue
        name = "nubbi_" + key
        if key in existing:
            name, enabled, standard = existing[key]
            status[key] = ("复用 " if enabled else "沿用停用状态 ") + name
            if not enabled or not standard or not browser_cli():
                continue
        if spec["kind"] == "npm" and not (HOME / key).is_dir() and not (key == "playwright" and browser_cli()):
            status[key] = "待补装"
            continue
        options = _options(key, spec)
        if options is None:
            status[key] = "未配置连接，保持关闭"
        else:
            additions[name] = options
            status[key] = ("远程入口 " if "url" in options else "本地入口 ") + name
    return additions, status


def launch(options: dict, arguments: list[str]) -> int:
    """按字段传入参数，保留现有 MCP 和项目外配置。
    @param options 本次进程需要的配置。
    @param arguments 传给 Codex 的参数。
    @returns 实际 CLI 退出码。
    """
    cmd = [str(_codex())]
    for name, settings in options.items():
        for field, value in settings.items():
            cmd.extend(["-c", f"mcp_servers.{name}.{field}=" + json.dumps(value, ensure_ascii=False)])
    return subprocess.run([*cmd, *arguments], cwd=ROOT).returncode


def main() -> int:
    """入口分为首次安装、环境核对和带项目工具的 Codex 启动。
    @returns 成功为零，部分依赖缺失为二，其他失败为一或 CLI 退出码。
    """
    action, *arguments = sys.argv[1:]
    if action == "install" and not arguments:
        return install(set(services()))
    receipt()
    options, status = configuration(services())
    if action == "check" and not arguments:
        print("项目文件与安装记录一致。以下为本地配置，授权和连接请在对应客户端确认。")
        for key, label in status.items():
            print(f"{key:<14} {label}")
        return 2 if "待补装" in status.values() else 0
    if action == "codex":
        return launch(options, arguments)
    raise RuntimeError("请使用 pnpm workflow、workflow:install 或 workflow:check。")


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, RuntimeError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        sys.exit(f"工作流未完成。{error}")
