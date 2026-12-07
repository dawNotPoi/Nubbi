const path = require("node:path");
const { createRequire } = require("node:module");

// 复用项目的 Sharp，将内嵌字体的 SVG 按两倍尺寸栅格化。
const next = require.resolve("next", { paths: [path.resolve(__dirname, "../../nubbi-blog")] });
const sharp = createRequire(next)("sharp");
const [svg, png] = process.argv.slice(2);
sharp(svg, { density: 144 }).png().toFile(png).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
