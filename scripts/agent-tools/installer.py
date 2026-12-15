"""按锁定的来源安装工作流。所有新增依赖都位于单独的工作区目录。"""

import hashlib
import json
import os
from pathlib import Path, PureWindowsPath
import re
import shutil
import subprocess
import tempfile
from urllib.request import urlopen

from uninstall import fingerprint, record_sources

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
HOME = ROOT / ".nubbi-tools"
CATALOG = json.loads((HERE / "catalog.json").read_bytes())
OWNER = "nubbi-workflow-v1"


def receipt() -> dict:
    """核对项目入口与本地安装树，避免把手工改动纳入下一次卸载。
    @returns 已验证的本地安装凭据。
    """
    actual = fingerprint(HOME)
    record = json.loads((HOME / "install.json").read_bytes())
    if (record.get("owner") != OWNER or record.get("payload") != actual
            or record.get("sources") != record_sources(ROOT)):
        raise RuntimeError("工作流文件有变化。请先检查 .nubbi-tools/install.json，未覆盖原件。")
    return record


def browser_cli() -> Path | None:
    """复用随本机开发环境提供、已核对版本的 Playwright。无需安装第二份浏览器。
    @returns 本机原生 MCP 命令入口，不匹配时返回空值。
    """
    folder = Path.home() / ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright-core"
    manifest = folder / "package.json"
    if manifest.is_file() and (folder / "cli.js").is_file():
        spec = json.loads(manifest.read_bytes())
        if spec.get("name") == "playwright-core" and spec.get("version") == CATALOG["playwright"]["fallback"]:
            return folder / "cli.js"
    return None


def _copy_locked(target: Path, seed: Path | None, prefix: str, files: dict, url: str) -> None:
    """只取清单逐项列出的文件。在线下载和离线导入执行完全相同的摘要校验。"""
    for name, digest in files.items():
        parts = name.split("/")
        if any(not re.fullmatch(r"[\w.-]+", part) or part.endswith(".") or PureWindowsPath(part).is_reserved()
               for part in parts):
            raise RuntimeError("文件路径异常")
        if seed:
            data = (seed / prefix / name).read_bytes()
        else:
            with urlopen(url + name, timeout=20) as response:
                data = response.read(2 * 1024 * 1024)
        if hashlib.sha256(data).hexdigest() != digest:
            raise RuntimeError(f"来源校验失败 {prefix}/{name}")
        path = target / prefix / name
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("xb") as stream:
            stream.write(data)


def _bundle(target: Path, seed: Path | None, key: str, spec: dict) -> str:
    """上游启动脚本、全局钩子和自动下载器不在项目工作流的执行路径中。"""
    if spec["kind"] == "skill":
        folder = "" if spec["path"] == "." else spec["path"] + "/"
        url = f"https://raw.githubusercontent.com/{spec['repo']}/{spec['ref']}/{folder}"
        _copy_locked(target, seed, key, spec["files"], url)
        header = (target / key / "SKILL.md").read_text("utf-8-sig").split("\n---", 1)[0]
        if not re.search(r"(?m)^name:\s*['\"]?" + re.escape(spec["skill"]) + r"['\"]?\s*$", header):
            raise RuntimeError(f"{key} 的 Skill 名称不符")
        return spec["ref"]
    url = f"https://unpkg.com/{spec['package']}@{spec['version']}/"
    _copy_locked(target, seed, "npm/" + key, spec["files"], url)
    if key == "drawio":
        lib = spec["pako"]
        _copy_locked(target, seed, "npm/pako", lib["files"], f"https://unpkg.com/pako@{lib['version']}/")
    return spec["version"]


def npm_entry(folder: Path, spec: dict) -> Path:
    """从真实 npm 清单解析 Node 入口，避免使用全局命令。
    @param folder 单个工具的隔离目录。
    @param spec 清单中的包与版本。
    @returns 校验过的脚本路径。
    """
    package = folder / "node_modules" / spec["package"]
    info = json.loads((package / "package.json").read_bytes())
    if info["name"] != spec["package"] or info["version"] != spec["version"]:
        raise RuntimeError(f"包版本不符 {spec['package']}")
    bins = info["bin"]
    path = (package / (bins if isinstance(bins, str) else bins[spec["bin"]])).resolve()
    if not path.is_file() or not path.is_relative_to(package.resolve()):
        raise RuntimeError("npm 入口不在指定目录")
    return path


def _npm(temp: Path, target: Path, spec: dict) -> None:
    """禁用安装钩子和全局写入。仅在包及入口完整时发布，失败只留下待补装状态。"""
    name = f"{spec['package']}@{spec['version']}"
    if not re.fullmatch(r"(@[a-z0-9-]+/)?[a-z0-9-]+@\d+\.\d+\.\d+", name):
        raise RuntimeError("需要固定的 npm 包名和版本")
    work = temp / target.name
    work.mkdir()
    (work / "package.json").write_text('{"private":true}\n', "utf8")
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        raise RuntimeError("找不到 npm")
    cmd = [npm, "install", "--prefix", ".", "--workspaces=false", "--global=false", "--ignore-scripts",
           "--no-bin-links", "--no-audit", "--no-fund", "--fetch-retries=0", "--fetch-timeout=30000",
           "--cache", str(temp / "cache"), "--save-exact", name]
    result = subprocess.run(cmd, cwd=work, timeout=300, capture_output=True, text=True, errors="replace")
    if result.returncode:
        code = re.search(r"(EACCES|EPERM|ENETUNREACH|EAI_AGAIN|ETIMEDOUT|ENOTFOUND|ECONNRESET|E\d{3})", result.stderr)
        raise RuntimeError("npm 安装失败 " + (code[1] if code else str(result.returncode)))
    npm_entry(work, spec)
    fingerprint(work)
    work.rename(target)


def install(existing: set[str], seed: Path | None = None) -> int:
    """新装时先校验全部资料，再将整个目录移入项目。重试只补缺少的 npm 依赖。
    @param existing Codex 已有的服务，无需重复安装。
    @param seed 首次部署时经过校验的离线文件目录。
    @returns 所有依赖就绪返回零，仍有待补项返回二。
    """
    first = not os.path.lexists(HOME)
    record = ({"owner": OWNER, "sources": record_sources(ROOT), "installed": {}}
              if first else receipt())
    missing = {}
    with tempfile.TemporaryDirectory(dir=ROOT, prefix=".nw-install-") as scratch:
        temp = Path(scratch)
        target = temp / "payload" if first else HOME
        if first:
            target.mkdir()
        prepared = []
        try:
            for key, spec in CATALOG.items():
                if not re.fullmatch("[a-z][a-z0-9-]*", key):
                    raise RuntimeError("未知工具名称")
                kind = spec["kind"]
                if kind in ("skill", "source"):
                    if first:
                        record["installed"][key] = _bundle(target, seed, key, spec)
                elif key in existing or kind == "remote":
                    continue
                elif key == "playwright" and browser_cli():
                    continue
                elif not (target / key).exists():
                    print(f"正在安装 {key} …", flush=True)
                    try:
                        _npm(temp, target / key, spec)
                    except (OSError, RuntimeError, subprocess.SubprocessError) as error:
                        missing[key] = str(error)
                        print(f"{key} 待补装，{error}")
                    else:
                        prepared.append(key)
                        record["installed"][key] = spec["version"]
            record["pending"] = sorted(missing)
            record["reused"] = sorted(existing)
            record["payload"] = fingerprint(target)
            out = temp / "receipt.json"
            out.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", "utf8")
            out.replace(target / "install.json")
            if first:
                target.rename(HOME)
        except BaseException:
            if not first:
                for key in prepared:
                    (target / key).rename(temp / key)
            raise
    print("已保存项目安装记录 .nubbi-tools/install.json")
    return 2 if missing else 0
