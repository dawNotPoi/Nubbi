const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { createRequire } = require("node:module");

const projectRoot = path.resolve(__dirname, "../..");
const generator = path.join(__dirname, "generate-excalidraw/scripts/build_excalidraw.py");
const fontStack = "'Kalam', 'Long Cang', cursive";

/** 把场景属性作为 SVG 属性值写入，避免颜色或标签破坏 XML 结构。 */
function escapeXml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** 沿相邻的最后一段画开放箭头，折线和反向连线共享同一套方向计算。 */
function arrowTip(tip, next, size) {
  const angle = Math.atan2(next[1] - tip[1], next[0] - tip[0]);
  const wing = (offset) => [
    tip[0] + size * Math.cos(angle + offset),
    tip[1] + size * Math.sin(angle + offset),
  ];
  return [wing(-0.48), tip, wing(0.48)];
}

/** 根据源图的布局和随机种子绘制笔触，保证多次预览时节点位置一致。 */
function sketch(element, pen) {
  const { x, y, width, height, type } = element;
  const style = {
    seed: element.seed,
    stroke: element.strokeColor,
    strokeWidth: element.strokeWidth,
    fill: element.backgroundColor === "transparent" ? undefined : element.backgroundColor,
    fillStyle: element.fillStyle,
    roughness: element.roughness,
    bowing: 0.55,
    preserveVertices: true,
    strokeLineDash: { dashed: [8, 7], dotted: [2, 5] }[element.strokeStyle],
  };
  const strokes = [];
  if (type === "line" || type === "arrow") {
    const points = element.points.map(([dx, dy]) => [x + dx, y + dy]);
    strokes.push(pen.linearPath(points, style));
    const last = points.length - 1;
    if (last > 0 && element.startArrowhead) strokes.push(pen.linearPath(arrowTip(points[0], points[1], 12), style));
    if (last > 0 && element.endArrowhead) strokes.push(pen.linearPath(arrowTip(points[last], points[last - 1], 12), style));
  } else if (type === "ellipse") {
    strokes.push(pen.ellipse(x + width / 2, y + height / 2, width, height, style));
  } else if (type === "diamond") {
    strokes.push(pen.polygon([[x + width / 2, y], [x + width, y + height / 2],
      [x + width / 2, y + height], [x, y + height / 2]], style));
  } else {
    const r = element.roundness ? Math.min(18, width / 6, height / 5) : 0;
    const right = x + width;
    const bottom = y + height;
    const outline = [
      `M ${x + r} ${y} H ${right - r} Q ${right} ${y} ${right} ${y + r}`,
      `V ${bottom - r} Q ${right} ${bottom} ${right - r} ${bottom}`,
      `H ${x + r} Q ${x} ${bottom} ${x} ${bottom - r}`,
      `V ${y + r} Q ${x} ${y} ${x + r} ${y} Z`,
    ].join(" ");
    strokes.push(pen.path(outline, style));
  }
  const ink = strokes.flatMap((drawing) => pen.toPaths(drawing)).map((p) => {
    const dash = style.strokeLineDash && p.fill === "none" ? ` stroke-dasharray="${style.strokeLineDash.join(" ")}"` : "";
    return `<path d="${p.d}" stroke="${escapeXml(p.stroke)}" stroke-width="${p.strokeWidth}" fill="${escapeXml(p.fill)}"${dash}/>`;
  });
  return `<g opacity="${element.opacity / 100}" stroke-linecap="round" stroke-linejoin="round">${ink.join("")}</g>`;
}

/** 保留上游导出的画布、换行和文本对齐，只替换图形笔触与手写字体的回退顺序。 */
function preview(scene, svg, pen) {
  const elements = scene.elements.filter((element) => !element.isDeleted);
  const lines = svg.trimEnd().split(/\r?\n/);
  const first = lines.findIndex((line) => line.startsWith("</defs>")) + 2;
  const body = lines.slice(first, -1);
  if (first < 2 || body.length !== elements.length) throw new Error("上游 SVG 结构改变，无法逐元素校验预览");
  const result = elements.map((element, index) => {
    if (element.type === "text") return body[index].replace(/font-family="Excalifont[^"]*"/, `font-family="${fontStack}"`);
    if (element.type === "frame") return body[index];
    return sketch(element, pen);
  });
  return [...lines.slice(0, first), ...result, "</svg>", ""].join("\n");
}

/** 为离线 PNG 使用与 SVG 一致的本地字库，避免栅格化时回退到系统字体。 */
function rasterize(svg, png, fontConfig) {
  const fonts = path.join(__dirname, "handwriting-fonts").replaceAll("\\", "/");
  const cache = path.join(require("node:os").tmpdir(), "nubbi-diagram-font-cache").replaceAll("\\", "/");
  fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(fontConfig, `<fontconfig><dir>${escapeXml(fonts)}</dir><cachedir>${escapeXml(cache)}</cachedir></fontconfig>`);
  // Windows 上原生文字引擎在进程启动时读取配置，单独启动栅格化进程才能可靠地指定字库。
  const convert = spawnSync(process.execPath,
    [path.join(__dirname, "raster-handwriting.cjs"), svg, png],
    { env: { ...process.env, FONTCONFIG_FILE: fontConfig }, encoding: "utf8" });
  if (convert.error) throw convert.error;
  if (convert.status !== 0) throw new Error(convert.stderr || "手写图 PNG 导出失败");
}

/** 使用相邻临时目录完成生成和校验，再将成功的结果放到输入文件旁。 */
function render(input, withPng) {
  if (!input.endsWith(".scene.json")) throw new Error("输入文件名应以 .scene.json 结尾");
  const source = path.resolve(input);
  const prefix = source.slice(0, -".scene.json".length);
  const mermaid = require.resolve("mermaid", { paths: [path.join(projectRoot, "client")] });
  const pen = createRequire(mermaid)("roughjs").generator();
  const temp = fs.mkdtempSync(path.join(path.dirname(source), ".draw-"));
  const editable = path.join(temp, "diagram.excalidraw");
  const svg = path.join(temp, "diagram.svg");
  const png = path.join(temp, "diagram.png");
  const fontConfig = path.join(temp, "fonts.conf");
  try {
    const build = spawnSync(process.platform === "win32" ? "python" : "python3",
      [generator, source, editable, "--svg", svg, "--simple-svg"], { encoding: "utf8" });
    if (build.error) throw build.error;
    if (build.status !== 0) throw new Error(build.stderr || "场景生成失败");
    const scene = JSON.parse(fs.readFileSync(editable, "utf8"));
    fs.writeFileSync(svg, preview(scene, fs.readFileSync(svg, "utf8"), pen));
    const embed = spawnSync(process.platform === "win32" ? "python" : "python3",
      [path.join(__dirname, "embed-handwriting.py"), svg], { encoding: "utf8" });
    if (embed.error) throw embed.error;
    if (embed.status !== 0) throw new Error(embed.stderr || "手写字体嵌入失败");
    if (embed.stderr) process.stderr.write(embed.stderr);
    if (withPng) rasterize(svg, png, fontConfig);
    fs.renameSync(editable, prefix + ".excalidraw");
    fs.renameSync(svg, prefix + ".svg");
    if (withPng) fs.renameSync(png, prefix + ".png");
    console.log(`已生成 ${scene.elements.length} 个元素：${prefix}.excalidraw、${prefix}.svg${withPng ? "、" + prefix + ".png" : ""}`);
  } finally {
    for (const file of [editable, svg, png, fontConfig]) fs.rmSync(file, { force: true });
    fs.rmdirSync(temp);
  }
}

if (!process.argv[2] || process.argv[2] === "--help") {
  console.log("node .agent/tools/render-handdrawn.cjs <文件名.scene.json> [--png]");
} else {
  render(process.argv[2], process.argv.includes("--png"));
}
