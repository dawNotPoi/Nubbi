import { existsSync } from "node:fs";
import console from "node:console";
import { readFile } from "node:fs/promises";
import process from "node:process";
import express from "express";

const dev = process.argv.includes("--dev");
for (const path of [".env.local", ".env"]) {
  if (existsSync(path)) process.loadEnvFile(path);
}
process.env.NODE_ENV = dev ? "development" : "production";
const port = Number(process.env.PORT || 3002);
const host = process.env.HOST || "127.0.0.1";
const app = express();
app.disable("x-powered-by");
app.disable("etag");

const vite = dev ? await (await import("vite")).createServer({
  server: { middlewareMode: true },
  appType: "custom",
}) : null;
const built = dev ? null : await import("./dist/server/render.js");
const shell = dev ? "" : await readFile("dist/client/index.html", "utf8");

/** 开发时每次读取新模块，生产环境复用构建产物。 */
async function renderer() {
  return vite ? vite.ssrLoadModule("/server/render.ts") : built;
}

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
app.get(["/home", "/index.html"], (_req, res) => res.redirect(308, "/"));
app.get("/robots.txt", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.type("text/plain").send((await renderer()).robots());
});
app.get(/^\/sitemap(?:-([1-9]\d*))?\.xml$/, async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const xml = await (await renderer()).sitemap(req.params[0]);
    if (!xml) return res.sendStatus(404);
    res.type("application/xml").send(xml);
  } catch {
    res.setHeader("Retry-After", "60");
    res.sendStatus(503);
  }
});
app.get("/api/search", async (req, res) => {
  // 只有已公开的搜索提示允许跨站匿名读取，不启用凭据，也不转发调用方的请求头。
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  try {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    res.json(await (await renderer()).search(q));
  } catch {
    res.status(503).json({ message: "暂时无法搜索" });
  }
});

if (vite) {
  app.use(vite.middlewares);
} else {
  // 哈希资源长期缓存，教程原图缓存一周，头像和首页插画每次向服务端确认是否更新。
  app.use("/assets", express.static("dist/client/assets", { immutable: true, maxAge: "1y" }));
  app.use("/tutorials", express.static("dist/client/tutorials", { index: false, redirect: false, maxAge: "7d" }));
  app.use(express.static("dist/client", { index: false, redirect: false, maxAge: 0 }));
}

app.get(/.*/, async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const path = req.originalUrl;
  if (!path.startsWith("/") || path.startsWith("//")) return res.sendStatus(400);
  if (/^\/blog(?:\/[\w-]+)?\/$/.test(req.path)) {
    return res.redirect(308, req.path.slice(0, -1) + path.slice(req.path.length));
  }
  try {
    const template = vite
      ? await vite.transformIndexHtml(path, await readFile("index.html", "utf8"))
      : shell;
    const { status, html } = await (await renderer()).render(path, template);
    if (status === 503) res.setHeader("Retry-After", "60");
    if (status >= 400) res.setHeader("X-Robots-Tag", "noindex");
    res.status(status).type("html").send(html);
  } catch (error) {
    if (vite && error instanceof Error) console.error(error.stack);
    res.setHeader("X-Robots-Tag", "noindex");
    res.status(500).type("text/plain").send("页面暂时无法打开，请稍后重试。");
  }
});

app.listen(port, host, () => console.log(`Dawn · http://${host}:${port}`));
