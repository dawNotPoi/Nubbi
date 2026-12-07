const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "../../..");
const NODE_PATHS = [
  path.join(__dirname, "node_modules"),
  path.join(ROOT, "client/node_modules"),
  path.join(ROOT, "node_modules/.pnpm/node_modules"),
];
const FONT_DIR = path.resolve(__dirname, "../handwriting-fonts");
const { faces, resolveHand } = require("./hand-font.cjs");

/** SVG 只需当前字形。编辑器另载完整的本地字库，输入新字时也能沿用同一笔迹。 */
function fontStyles(text, selectedFaces) {
  const result = spawnSync("python", [path.resolve(__dirname, "../embed-handwriting.py"), "--css"], {
    input: JSON.stringify({ text, fonts: selectedFaces.map(([family, file]) => [family, file]) }),
    encoding: "utf8", maxBuffer: 32 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) throw result.error || new Error(result.stderr);
  if (result.stderr.trim()) console.warn(result.stderr.trim());
  return result.stdout;
}

/** 使用 Haklex 原生 Scene 生成 SVG，并让 React 转义场景文字和背景属性。 */
async function render(input, png) {
  const scene = JSON.parse(fs.readFileSync(input, "utf8"));
  if (!Array.isArray(scene.elements) || !scene.elements.some((el) => !el.isDeleted)) {
    throw new Error("白板需要至少一个可见元素。");
  }
  const esbuild = require(require.resolve("esbuild", { paths: NODE_PATHS }));
  const cache = fs.mkdtempSync(path.join(os.tmpdir(), "nubbi-haklex-"));
  try {
    const moduleFile = path.join(cache, "render.cjs");
    const entry = [
      'import React from "react";',
      'import { renderToStaticMarkup } from "react-dom/server";',
      'import { Scene, computeSceneBounds } from "@haklex/rich-ext-whiteboard/scene";',
      'export function draw(scene, handFontOverride) {',
      '  const b = computeSceneBounds(scene.elements.filter(el => !el.isDeleted));',
      '  const graphic = React.createElement(Scene, { scene, handFontOverride });',
      '  const background = React.createElement("rect", { x: b.minX, y: b.minY, width: b.width, height: b.height, fill: scene.appState?.viewBackgroundColor || "#fff" });',
      '  return { svg: renderToStaticMarkup(graphic), bg: renderToStaticMarkup(background), width: Math.ceil(b.width), height: Math.ceil(b.height) };',
      '}',
    ].join("\n");
    await esbuild.build({
      stdin: { contents: entry, resolveDir: __dirname }, outfile: moduleFile,
      bundle: true, format: "cjs", platform: "node", nodePaths: NODE_PATHS,
      define: { "process.env.NODE_ENV": '"production"' }, logLevel: "silent",
    });
    const hand = resolveHand(scene.appState?.nubbiChineseHand);
    const { svg, bg, width, height } = require(moduleFile).draw(scene, hand.stack);
    const text = scene.elements.filter((el) => !el.isDeleted).map((el) => el.text || "").join("");
    const styles = fontStyles(text, hand.faces);
    const notice = faces.map(([, , license]) => fs.readFileSync(path.join(FONT_DIR, license), "utf8")).join("\n\n");
    const output = svg.replace(/<svg\b[^>]*>/, (tag) => {
      const fixed = tag.replace(/ style="[^"]*"/, "").replace("<svg ", `<svg width="${width}" height="${height}" `);
      return fixed + (styles ? `<metadata><![CDATA[${notice}]]></metadata><defs><style>${styles}</style></defs>` : "") + bg;
    });
    const filename = input.replace(/\.excalidraw$/i, "") + ".svg";
    fs.writeFileSync(filename, output);
    console.log(filename);
    if (process.argv.includes("--editor")) {
      const { writeEditor } = require("./editor-page.cjs");
      const editorFonts = faces.map(([family, file]) => {
        const bytes = fs.readFileSync(path.join(FONT_DIR, file));
        return `@font-face{font-family:"${family}";src:url(data:font/ttf;base64,${bytes.toString("base64")}) format("truetype");font-weight:400;font-style:normal}`;
      }).join("\n");
      await writeEditor({ esbuild, scene, svg: output.replace(styles, ""), styles: editorFonts, input, nodePaths: NODE_PATHS });
    }
    if (png) {
      const fontConfig = path.join(cache, "fonts.conf");
      const xml = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
      fs.writeFileSync(fontConfig, `<fontconfig><dir>${xml(FONT_DIR)}</dir><cachedir>${xml(cache)}</cachedir></fontconfig>`);
      const raster = spawnSync(process.execPath, [path.resolve(__dirname, "../raster-handwriting.cjs"), filename, filename.replace(/\.svg$/, ".png")],
        { encoding: "utf8", env: { ...process.env, FONTCONFIG_FILE: fontConfig } });
      if (raster.error || raster.status !== 0) throw raster.error || new Error(raster.stderr);
    }
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
  }
}

const input = process.argv[2];
if (!input || !input.toLowerCase().endsWith(".excalidraw")) {
  console.error("用法：node render.cjs <白板.excalidraw> [--png]");
  process.exitCode = 1;
} else {
  render(path.resolve(input), process.argv.includes("--png")).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
