"""按项目安装凭据卸载开发工作流，不依赖 Git 或外部工具。"""

import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import stat
import sys
import tempfile


SHARED = ("AGENTS.md", "docs/infrastructure/PRD.md", ".gitignore", ".dockerignore", "package.json")
DEDICATED = (
    "docs/infrastructure/agent-tools.md", "scripts/agent-tools/catalog.json",
    "scripts/agent-tools/installer.py", "scripts/agent-tools/workflow.py",
    "scripts/agent-tools/runtime.mjs", "scripts/agent-tools/uninstall.py",
)
COMMANDS = ("workflow", "workflow:check", "workflow:install", "workflow:uninstall")


def _plain(path: Path) -> bool:
    """拒绝软链接、Windows 联接和特殊文件，返回是否为普通目录。"""
    info = path.lstat()
    if not getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
        if stat.S_ISDIR(info.st_mode):
            return True
        if stat.S_ISREG(info.st_mode) and info.st_nlink == 1:
            return False
    raise RuntimeError(f"路径不是普通文件或目录，已保留 {path}")


def _checked(root: Path, name: str, directory: bool = False) -> Path:
    """仅允许操作工作区内的固定路径，逐层核对以拒绝父目录联接。"""
    path = root / name
    if not _plain(root) or root.resolve() != root.absolute():
        raise RuntimeError(f"请使用工作区实际目录 {root.resolve()}")
    for parent in path.relative_to(root).parents:
        if not _plain(root / parent):
            raise RuntimeError(f"目录异常 {root / parent}")
    if _plain(path) != directory or path.resolve() != path.absolute():
        raise RuntimeError(f"工作流路径异常 {path}")
    return path


def fingerprint(folder: Path) -> str:
    """校验安装树的目录、相对文件名和文件内容，仅豁免根部安装凭据本身。
    @param folder 独立安装目录。
    @returns 安装树的 SHA-256 十六进制摘要。
    """
    if not _plain(folder) or folder.resolve() != folder.absolute():
        raise RuntimeError(f"安装目录异常 {folder}")
    digest = hashlib.sha256()
    pending = [folder]
    while pending:
        current = pending.pop()
        for path in sorted(current.iterdir(), key=lambda item: item.name):
            directory = _plain(path)
            if current == folder and path.name == "install.json" and not directory:
                continue
            digest.update(path.relative_to(folder).as_posix().encode() + b"\0")
            if directory:
                digest.update(b"D")
                pending.append(path)
            else:
                with path.open("rb") as stream:
                    digest.update(b"F" + hashlib.file_digest(stream, "sha256").digest())
    return digest.hexdigest()


def _split(name: str, data: bytes) -> tuple[bytes, bytes]:
    """仅摘出标记区或四条脚本，保留其他内容的字节、换行和后续修改。"""
    lines = data.splitlines(keepends=True)
    if name == "package.json":
        expected = json.loads(data)
        removed = []
        for key in COMMANDS:
            expected["scripts"].pop(key)
            pattern = rb'[ \t]*"' + key.encode() + rb'"[ \t]*:.*,[ \t]*\r?\n'
            matches = [line for line in lines if re.fullmatch(pattern, line)]
            if len(matches) != 1:
                raise RuntimeError(f"无法唯一定位脚本 {key}")
            removed.append(matches[0])
        kept = b"".join(line for line in lines if line not in removed)
        if json.loads(kept) != expected:
            raise RuntimeError("移除工作流脚本会影响其他配置，已中止。")
        return b"".join(removed), kept
    template = b"# nubbi-workflow:%s" if name.startswith(".") else b"<!-- nubbi-workflow:%s -->"
    start, end = template % b"start", template % b"end"
    marks = [line.rstrip(b"\r\n") for line in lines]
    if marks.count(start) != 1 or marks.count(end) != 1 or marks.index(start) >= marks.index(end):
        raise RuntimeError(f"{name} 中的工作流边界缺失、重复或次序异常。")
    first, last = marks.index(start), marks.index(end) + 1
    return b"".join(lines[first:last]), b"".join(lines[:first] + lines[last:])


def _plan(root: Path) -> tuple[dict, dict]:
    """路径由脚本固定，安装记录只能提供摘要，不能指定删除目标。"""
    hashes, changes = {}, {}
    for name in SHARED + DEDICATED:
        data = _checked(root, name).read_bytes()
        owned, rest = _split(name, data) if name in SHARED else (data, None)
        hashes[name] = hashlib.sha256(owned.replace(b"\r\n", b"\n")).hexdigest()
        changes[name] = (data, rest)
    return hashes, changes


def record_sources(root: Path) -> dict:
    """记录专用文件和共享文件中仅属于本工作流的片段。
    @param root Nubbi 项目根目录。
    @returns 项目相对路径与对应内容摘要的映射。
    """
    return _plan(root)[0]


def _apply(root: Path, changes: dict, receipt: bytes, payload: str) -> None:
    """同盘暂存原件，全部移出并核对后再清理；遇文件锁时还原之前的操作。"""
    stage = Path(tempfile.mkdtemp(dir=root, prefix=".nw-"))
    saved = []
    tree = stage / "payload"
    try:
        _checked(root, stage.name, directory=True)
        for name, (before, after) in changes.items():
            path = _checked(root, name)
            backup = stage / str(len(saved))
            if path.read_bytes() != before:
                raise RuntimeError(f"{name} 刚被修改，请重新检查。")
            path.rename(backup)
            saved.append((backup, path, after))
            if after is not None:
                with path.open("xb") as stream:
                    stream.write(after)
                shutil.copymode(backup, path)
        runtime = _checked(root, ".nubbi-tools", directory=True)
        runtime.rename(tree)
        saved.append((tree, runtime, None))
        if fingerprint(tree) != payload or (tree / "install.json").read_bytes() != receipt:
            raise RuntimeError("安装目录在卸载过程中发生变化。")
    except BaseException:
        for backup, path, after in reversed(saved):
            if path.exists() and (after is None or _plain(path) or path.read_bytes() != after):
                raise RuntimeError(f"存在并发修改，已保留原件 {stage}") from None
            backup.replace(path)
        stage.rmdir()
        raise
    shutil.rmtree(_checked(root, tree.relative_to(root).as_posix(), directory=True))
    for backup, _, _ in saved[:-1]:
        backup.unlink()
    stage.rmdir()
    scripts = _checked(root, "scripts/agent-tools", directory=True)
    if not any(scripts.iterdir()):
        scripts.rmdir()


def main() -> int:
    """先校验整份安装证据，再预览或执行卸载。
    @returns 验证或卸载成功返回零。
    """
    parser = argparse.ArgumentParser(description="移除当前 Nubbi 工作区的开发工作流")
    parser.add_argument("--dry-run", action="store_true", help="只验证并预览，不写入")
    args = parser.parse_args()
    root = Path(__file__).absolute().parents[2]
    receipt = _checked(root, ".nubbi-tools/install.json").read_bytes()
    record = json.loads(receipt)
    if not isinstance(record, dict) or record.get("owner") != "nubbi-workflow-v1":
        raise RuntimeError("安装凭据无效，拒绝卸载。")
    sources, changes = _plan(root)
    if sources != record.get("sources"):
        raise RuntimeError("专用文件或工作流接入片段发生变化，请先备份并核对安装记录。")
    if fingerprint(root / ".nubbi-tools") != record.get("payload"):
        raise RuntimeError("本地安装目录有额外文件或内容变动，请先备份并检查。")
    print("仅撤回工作流片段  " + "、".join(SHARED))
    print("移除  " + "、".join((*DEDICATED, ".nubbi-tools/")))
    if args.dry_run:
        print("预览完成，未改动文件。")
    else:
        _apply(root, changes, receipt, record["payload"])
        print("工作流已卸载，保留项目其他内容和历史记录。")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, RuntimeError, ValueError, KeyError, TypeError) as error:
        sys.exit(f"卸载未完成，请核对后重试。{error}")
