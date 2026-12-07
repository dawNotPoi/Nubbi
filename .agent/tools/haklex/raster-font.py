"""将导出 SVG 内使用的文楷字形交给 PNG 栅格器。临时字库只用于本次导出。"""

import base64
import io
import re
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace
from xml.etree import ElementTree

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont, woff2


def decode_brotli(data):
    """在 Python 缺少 Brotli 扩展时复用 Node 自带的解码器。"""
    js = "process.stdout.write(require('zlib').brotliDecompressSync(require('fs').readFileSync(0)))"
    return subprocess.run(["node", "-e", js], input=data, capture_output=True, check=True).stdout


def build_font(svg, directory):
    """合并当前图实际用到的字形，避免栅格器误把同名字库分片当作单一字体。"""
    if not woff2.haveBrotli:
        woff2.brotli = SimpleNamespace(decompress=decode_brotli)
        woff2.haveBrotli = True
    root = ElementTree.parse(svg).getroot()
    namespace = "{http://www.w3.org/2000/svg}"
    points = {ord(c) for t in root.iter(namespace + "text") for c in "".join(t.itertext())}
    styles = "".join(s.text or "" for s in root.iter(namespace + "style"))
    glyphs = {".notdef": TTGlyphPen(None).glyph()}
    metrics = {".notdef": (500, 0)}
    cmap = {}
    latin_codes = set()
    builder = None
    for encoded in re.findall(r"data:font/woff2;base64,([\w+/=]+)", styles):
        with TTFont(io.BytesIO(base64.b64decode(encoded))) as face:
            if face["name"].getDebugName(1) == "Excalifont":
                # 保留原字体的字距与连字数据，由栅格器按 SVG 的字体顺序选择。
                latin_codes.update(face.getBestCmap())
                face.flavor = None
                face.save(Path(directory) / "excalifont.ttf")
                continue
            glyph_set = face.getGlyphSet()
            codes = face.getBestCmap()
            if builder is None:
                builder = FontBuilder(face["head"].unitsPerEm, isTTF=True)
                ascent, descent = face["hhea"].ascent, face["hhea"].descent
            for code in (points - cmap.keys()) & codes.keys():
                name = f"u{code:04X}"
                glyph = codes[code]
                drawing = DecomposingRecordingPen(glyph_set)
                glyph_set[glyph].draw(drawing)
                pen = TTGlyphPen(None)
                drawing.replay(pen)
                glyphs[name] = pen.glyph()
                metrics[name] = face["hmtx"][glyph]
                cmap[code] = name
    if builder is None or not cmap:
        if points <= latin_codes:
            return
        raise ValueError("SVG 中缺少可用于 PNG 的内嵌手写字形")
    missing = sorted(code for code in points - cmap.keys() - latin_codes if not chr(code).isspace())
    if missing:
        raise ValueError("图中文字缺少字形：" + ", ".join(f"U+{c:04X}" for c in missing))
    builder.setupGlyphOrder(list(glyphs))
    builder.setupCharacterMap(cmap)
    builder.setupGlyf(glyphs)
    builder.setupHorizontalMetrics(metrics)
    builder.setupHorizontalHeader(ascent=ascent, descent=descent)
    builder.setupNameTable({"familyName": "Nubbi Raster Hand", "styleName": "Regular"})
    builder.setupOS2(sTypoAscender=ascent, sTypoDescender=descent, usWinAscent=ascent, usWinDescent=-descent)
    builder.setupPost()
    builder.save(Path(directory) / "nubbi-raster.ttf")


if __name__ == "__main__":
    build_font(*sys.argv[1:])
