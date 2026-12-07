"""用会议白板的定稿样式生成新图，也可以直接导出已有的 Excalidraw 白板。"""

import argparse
import json
import runpy
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory


HERE = Path(__file__).resolve().parent
BUILDER = HERE.parent / "generate-excalidraw/scripts/build_excalidraw.py"
# 每组依次为标题墨色、轮廓色和分组底色。
PALETTE = {
    "blue": ("#194f85", "#2673b7", "#e1effc"),
    "purple": ("#55358b", "#7650bb", "#ede6fa"),
    "green": ("#205d43", "#318357", "#e1f2e6"),
    "amber": ("#914817", "#ba6a20", "#fff0d5"),
}
BODY_INK = "#18263b"


def build_ink_scene(spec: dict) -> dict:
    """按元素用途补全墨色、字号和底色，交给现有场景构建器计算标签与连线。"""
    elements = []
    shadows = set()
    seen = set()
    for item in spec["elements"]:
        element_id = item.get("id")
        if not isinstance(element_id, str) or not element_id or element_id in seen:
            raise ValueError("每个元素需要独立的非空字符串 id")
        seen.add(element_id)
        tone = item.get("tone", "blue")
        if tone not in PALETTE:
            raise ValueError(f"{element_id} 的 tone 无效，可选值为 {', '.join(PALETTE)}")
        heading, outline, tint = PALETTE[tone]
        kind = item["kind"]
        if kind == "text":
            inks = {"body": (25, BODY_INK), "title": (47, "#111b2e"),
                    "subtitle": (27, "#3c4b61"), "heading": (31, heading)}
            size, color = inks[item.get("role", "body")]
            style = dict(fontSize=size, strokeColor=color, strokeWidth=1, textAlign="left")
        elif kind in ("rectangle", "ellipse", "diamond"):
            role = item.get("role", "card")
            background = {"card": "#ffffff", "panel": tint, "note": "#f8f9fc"}[role]
            style = dict(strokeColor=outline, backgroundColor=background, textColor=BODY_INK)
            if item.get("shadow", role != "panel"):
                shadows.add(element_id)
        elif kind in ("arrow", "line"):
            style = dict(strokeColor=outline, labelColor=heading)
        else:
            raise ValueError(f"{element_id} 的 kind 无效：{kind}")
        elements.append({**style, **item})

    if not elements:
        raise ValueError("白板至少需要一个元素")
    defaults = dict(roughness=0, fillStyle="solid", strokeWidth=2, fontFamily=5, fontSize=27)
    build_scene = runpy.run_path(str(BUILDER))["build_scene"]
    scene = build_scene({**spec, "elements": elements, "defaults": {**defaults, **spec.get("defaults", {})},
                         "appState": {"nubbiChineseHand": "pen", **spec.get("appState", {})}})
    for element in scene["elements"]:
        if element["id"] in shadows:
            element["shadow"] = True
    return scene


def export_diagram(source: Path) -> None:
    """在同级临时目录渲染全部格式，成功后再替换成品，已有白板源图只读。"""
    is_spec = source.name.lower().endswith(".ink.json")
    if not is_spec and source.suffix.lower() != ".excalidraw":
        raise ValueError("请输入 .ink.json 或 .excalidraw 文件")
    name = source.name[:-len(".ink.json")] if is_spec else source.stem
    content = source.read_bytes()
    if is_spec:
        scene = build_ink_scene(json.loads(content))
        content = (json.dumps(scene, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    with TemporaryDirectory(prefix=".haklex-", dir=source.parent) as directory:
        board = Path(directory) / (name + ".excalidraw")
        board.write_bytes(content)
        subprocess.run(["node", str(HERE / "render.cjs"), str(board), "--png", "--editor"],
                       stdout=subprocess.PIPE, check=True)
        extensions = [".svg", ".png", ".whiteboard.html"]
        if is_spec:
            extensions.append(".excalidraw")
        for extension in extensions:
            target = source.parent / (name + extension)
            (board.parent / target.name).replace(target)
            print(target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="新图 .ink.json 或已有白板 .excalidraw")
    try:
        export_diagram(parser.parse_args().source.resolve())
    except (OSError, KeyError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")
