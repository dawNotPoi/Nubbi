"""把场景实际用到的手写字形嵌入 SVG，使离线预览不依赖系统字体。"""

import base64
import io
import json
import sys
import unicodedata
from pathlib import Path
from xml.etree import ElementTree as ET

from fontTools import subset
from fontTools.ttLib import TTFont


SVG = "http://www.w3.org/2000/svg"
FONTS = Path(__file__).with_name("handwriting-fonts")


def font_styles(text: str, fonts: list) -> str:
    """按优先级嵌入实际用到的字符，保留手写字库的笔画和字距。"""
    remaining = {ord(c) for c in text if not c.isspace()}
    remaining.add(ord(" "))
    rules = []
    for family, filename in fonts:
        with TTFont(FONTS / filename, recalcTimestamp=False) as face:
            used = remaining.intersection(face.getBestCmap())
            if family == "Nubbi Pen":
                missing_han = sorted(c for c in remaining - used
                                     if unicodedata.name(chr(c), "").startswith("CJK UNIFIED IDEOGRAPH"))
                if missing_han:
                    codes = " ".join(f"U+{c:04X}" for c in missing_han)
                    print(f"Nubbi Pen fallback: {codes}", file=sys.stderr)
            if not used:
                continue
            options = subset.Options()
            options.name_IDs = ["*"]
            cutter = subset.Subsetter(options=options)
            cutter.populate(unicodes=used)
            cutter.subset(face)
            buffer = io.BytesIO()
            face.flavor = "woff"
            face.save(buffer)
            encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
            rules.append(f"@font-face{{font-family:'{family}';src:url(data:font/woff;base64,{encoded}) format('woff');font-weight:400;}}")
            remaining.difference_update(used)
    if remaining:
        points = ", ".join(f"U+{code:04X}" for code in sorted(remaining))
        print(f"手写字库未覆盖，将由阅读器回退显示：{points}", file=sys.stderr)
    return "".join(rules)


def embed(svg_path: Path) -> None:
    """给原有的 Kalam 和龙藏绘图器输出补上可离线打开的字形。"""
    source = svg_path.read_text(encoding="utf-8")
    root = ET.fromstring(source)
    labels = [el for el in root.iter(f"{{{SVG}}}text") if "Kalam" in el.get("font-family", "")]
    text = "".join("".join(el.itertext()) for el in labels)
    styles = font_styles(text, [("Kalam", "Kalam.ttf"), ("Long Cang", "LongCang.ttf")])
    licenses = [(FONTS / file).read_text(encoding="utf-8") for file in ("Kalam-OFL.txt", "Long-Cang-OFL.txt")]
    metadata = ET.Element("metadata")
    metadata.text = "\n\n".join(licenses)
    embedded = ET.tostring(metadata, encoding="unicode") + "<style>" + styles + "</style>"
    svg_path.write_text(source.replace("<defs>", "<defs>" + embedded, 1), encoding="utf-8")


if __name__ == "__main__":
    if sys.argv[1] == "--css":
        request = json.load(sys.stdin.buffer)
        sys.stdout.write(font_styles(request["text"], request["fonts"]))
    else:
        embed(Path(sys.argv[1]))
