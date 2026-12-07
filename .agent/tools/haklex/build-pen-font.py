"""用 Hanzi Writer Data 的汉字笔画中心线生成白板的细笔字形。"""

import argparse
import math
from pathlib import Path
import json
import tempfile

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont


def smooth_points(points):
    """在折角附近作二次曲线过渡，保留汉字笔顺的拐点。"""
    points = [tuple(point) for i, point in enumerate(points) if i == 0 or point != points[i - 1]]
    if len(points) < 2:
        return []
    curve = [points[0]]
    for a, b, c in zip(points, points[1:], points[2:]):
        step = min(0.24, 14 / math.dist(a, b), 14 / math.dist(b, c))
        start = tuple(b[k] + step * (a[k] - b[k]) for k in (0, 1))
        end = tuple(b[k] + step * (c[k] - b[k]) for k in (0, 1))
        curve.append(start)
        for t in (0.25, 0.50, 0.75, 1.0):
            curve.append(tuple((1-t)**2 * start[k] + 2*(1-t)*t*b[k] + t*t*end[k] for k in (0, 1)))
    curve.append(points[-1])
    sampled = [curve[0]]
    for a, b in zip(curve, curve[1:]):
        steps = math.ceil(math.dist(a, b) / 11)
        for i in range(1, steps + 1):
            sampled.append(tuple(a[k] + (b[k] - a[k]) * i / steps for k in (0, 1)))
    return sampled


def draw_stroke(pen, points):
    """横画轻、竖画略重，两端渐细并收圆，避免小字号笔画粘连。"""
    points = smooth_points(points)
    if len(points) < 2:
        return
    lengths = [0]
    for a, b in zip(points, points[1:]):
        lengths.append(lengths[-1] + math.dist(a, b))
    left, right, tips = [], [], []
    for i, ((x, y), length) in enumerate(zip(points, lengths)):
        before, after = points[max(0, i-1)], points[min(len(points)-1, i+1)]
        angle = math.atan2(after[1]-before[1], after[0]-before[0])
        dx, dy = math.cos(angle), math.sin(angle)
        start_taper = 0.62 + 0.38 * min(1, length / 42)
        end_taper = 0.48 + 0.52 * min(1, (lengths[-1] - length) / 55)
        radius = (16.0 + 7.3 * abs(dy) + 1.4 * max(0, dx)) * start_taper * end_taper
        x += 0.032 * (y - 360)
        left.append((x - dy*radius, y + dx*radius))
        right.append((x + dy*radius, y - dx*radius))
        if i in (0, len(points) - 1):
            start_angle = angle + (math.pi / 2 if i else -math.pi / 2)
            tips.append([(x + math.cos(start_angle-j*math.pi/7)*radius,
                          y + math.sin(start_angle-j*math.pi/7)*radius) for j in range(1, 7)])
    polygon = left + tips[1] + right[::-1] + tips[0]
    pen.moveTo(polygon[0])
    for point in polygon[1:]:
        pen.lineTo(point)
    pen.closePath()


def build(source: Path, output: Path, extend: bool = False):
    """从上游中心线生成字形；扩充已有字库时只增加缺字，保留定稿的笔迹。"""
    if source.is_dir():
        data = {p.stem: json.loads(p.read_text("utf-8"))["medians"]
                for p in source.glob("*.json") if len(p.stem) == 1}
    else:
        data = json.loads(source.read_text("utf-8"))
    if not data:
        raise ValueError("输入中没有汉字笔画")
    if extend:
        with TTFont(output, recalcTimestamp=False) as original:
            known = original.getBestCmap()
            data = {char: strokes for char, strokes in data.items() if ord(char) not in known}
        if not data:
            return
    glyphs = {".notdef": TTGlyphPen(None).glyph()}
    metrics = {".notdef": (1024, 0)}
    cmap = {}
    for char, strokes in sorted(data.items()):
        pen = TTGlyphPen(None)
        for stroke in strokes:
            draw_stroke(pen, stroke)
        name = f"uni{ord(char):04X}"
        glyph = pen.glyph()
        glyphs[name] = glyph
        cmap[ord(char)] = name
        metrics[name] = (1024, min((p[0] for p in getattr(glyph, "coordinates", [])), default=0))
    if extend:
        with tempfile.TemporaryDirectory(dir=output.parent) as directory:
            temp_path = Path(directory) / output.name
            with TTFont(output, recalcTimestamp=False) as original:
                combined = {**original.getBestCmap(), **cmap}
                for name in cmap.values():
                    original["glyf"][name] = glyphs[name]
                    original["hmtx"][name] = metrics[name]
                original.setGlyphOrder(original["glyf"].glyphOrder)
                FontBuilder(font=original).setupCharacterMap(combined)
                original.save(temp_path)
            temp_path.replace(output)
        return
    font = FontBuilder(1024, isTTF=True)
    font.setupGlyphOrder(list(glyphs))
    font.setupCharacterMap(cmap)
    font.setupGlyf(glyphs)
    font.setupHorizontalMetrics(metrics)
    font.setupHorizontalHeader(ascent=920, descent=-104)
    notice = ("Copyright (C) 1999 Arphic Technology Co., Ltd. "
              "Nubbi, 2026-12-06: rebuilt the selected Hanzi Writer Data / Make Me a Hanzi "
              "stroke medians as rounded, tapered pen outlines. Distributed under the Arphic Public License.")
    font.setupNameTable({"familyName": "Nubbi Pen", "styleName": "Regular",
                         "fullName": "Nubbi Pen Regular", "psName": "NubbiPen-Regular",
                         "copyright": notice, "description": notice,
                         "licenseDescription": "Arphic Public License; see ARPHICPL.TXT."})
    font.setupOS2(sTypoAscender=920, sTypoDescender=-104, usWinAscent=960, usWinDescent=160)
    font.setupPost()
    font.save(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--extend", action="store_true", help="只添加已有字库中缺少的字")
    args = parser.parse_args()
    build(args.source, args.output, args.extend)
