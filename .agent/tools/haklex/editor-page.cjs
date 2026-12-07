const fs = require("node:fs");
const path = require("node:path");
const { profiles, resolveHand } = require("./hand-font.cjs");

/** 将缺失的浏览器端依赖固定到与本机 Haklex 发行版兼容的版本。 */
function browserDependency(name) {
  const parts = name.split("/");
  const pkg = name.startsWith("@") ? parts.splice(0, 2).join("/") : parts.shift();
  const versions = { "react": "19.3.0", "react-dom": "19.3.0", "lucide-react": "1.59.0", "@haklex/rich-editor-ui": "0.69.2" };
  const version = versions[pkg] || (pkg === "lexical" || pkg.startsWith("@lexical/") ? "0.53.0" : undefined);
  if (!version) throw new Error(`无法确定 ${pkg} 的版本`);
  const subpath = parts.length ? "/" + parts.join("/") : "";
  const deps = pkg === "react" ? "" : "?deps=react@19.3.0" + (pkg === "react-dom" ? "" : ",react-dom@19.3.0");
  return `https://esm.sh/${pkg}@${version}${subpath}${deps}`;
}

/**
 * 将官方编辑器与当前场景打包为可直接打开的 HTML，并保留离线 SVG 预览。
 * @param options 当前场景、渲染结果和本地构建环境。
 * @returns 编辑器文件路径。
 */
async function writeEditor({ esbuild, scene, svg, styles, input, nodePaths }) {
  const options = {
    entryPoints: [path.join(__dirname, "edit.mjs")], bundle: true, write: false,
    format: "esm", platform: "browser", minify: true, metafile: true,
    nodePaths, logLevel: "silent", define: { "process.env.NODE_ENV": '"production"' },
  };
  let result;
  try {
    result = await esbuild.build(options);
  } catch (error) {
    if (!error.errors?.length || error.errors.some((item) => !item.text.startsWith("Could not resolve"))) throw error;
    result = await esbuild.build({ ...options, external: ["react", "react-dom", "lucide-react", "lexical", "@lexical/*", "@haklex/rich-editor-ui"] });
  }
  const imports = Object.fromEntries(Object.values(result.metafile.outputs).flatMap((item) => item.imports)
    .filter((item) => item.external).map((item) => [item.path, browserDependency(item.path)]));
  const escape = (text) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
  const json = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
  const componentCss = fs.readFileSync(require.resolve("@haklex/rich-ext-whiteboard/style.css"), "utf8");
  const js = result.outputFiles[0].text;
  const id = path.basename(input);
  const selectedHand = resolveHand(scene.appState?.nubbiChineseHand);
  const fontOptions = Object.entries(profiles).map(([key, profile]) =>
    `<option value="${key}" data-stack="${escape(resolveHand(key).stack)}"${selectedHand.id === key ? " selected" : ""}>${escape(profile.label)}</option>`
  ).join("");
  const page = `<!doctype html><html lang="zh-CN" data-filename="${escape(id)}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(scene.appState?.name || id)} · Haklex</title>
<style>${componentCss}\n${styles}
*{box-sizing:border-box}body{margin:0;background:white;color:#252a30;font:14px system-ui,sans-serif}header{min-height:46px;padding:7px 16px;display:flex;align-items:center;gap:12px;border-bottom:1px solid #ddd}header strong{margin-right:auto}button{font:inherit;cursor:pointer;padding:5px 12px}#view{height:calc(100dvh - 48px);width:100%}#preview{padding:18px}#preview svg{display:block;margin:auto;max-width:100%;height:auto}[hidden]{display:none!important}
</style><script type="importmap">${json({ imports })}</script>
<header><strong>${escape(scene.appState?.name || id)}</strong><label>中文笔迹 <select id="chinese-hand" style="font:inherit;padding:4px">${fontOptions}</select></label><span id="status" role="status"></span><button id="edit">编辑白板</button><button id="save" hidden>下载修改后的源图</button></header>
<main id="preview">${svg}</main><main id="view" hidden></main>
<script type="application/json" id="scene">${json(scene)}</script><script type="text/plain" id="module">${js.replace(/<\/script/gi, "<\\/script")}</script>
<script>
const handPicker=document.getElementById("chinese-hand");
const initialHand=handPicker.selectedOptions[0].dataset.stack;
const handLabels=Array.from(document.querySelectorAll("#preview [font-family]")).filter(el=>el.getAttribute("font-family")===initialHand);
handPicker.addEventListener("change",()=>{for(const label of handLabels) label.setAttribute("font-family",handPicker.selectedOptions[0].dataset.stack)});
</script>
<script>document.getElementById('edit').onclick=async function(){this.disabled=true;const status=document.getElementById('status');status.textContent='正在打开编辑器…';const url=URL.createObjectURL(new Blob([document.getElementById('module').textContent],{type:'text/javascript'}));try{await import(url);status.textContent=''}catch(e){status.textContent='编辑器加载失败，请检查网络后重试';console.error(e);this.disabled=false}finally{URL.revokeObjectURL(url)}};</script></html>`;
  const filename = input.replace(/\.excalidraw$/i, ".whiteboard.html");
  fs.writeFileSync(filename, page);
  console.log(filename, Object.keys(imports).length ? "（编辑时需要联网加载依赖）" : "（离线编辑）");
  return filename;
}

module.exports = { writeEditor };
