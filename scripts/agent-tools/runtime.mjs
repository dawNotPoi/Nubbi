/**
 * 只在本次 MCP 子进程内复用 Nubbi 已安装的库。
 * 不在业务 node_modules 创建链接，也不向用户账户安装依赖。
 */
import { createRequire, registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const source = new URL("../../.nubbi-tools/npm/", import.meta.url);
const entry = process.argv[2];
const targets = new Map([
  ["eslint", "eslint/src/mcp-cli.js"],
  ["drawio", "drawio/src/index.js"],
]);
if (!targets.has(entry)) throw new Error("未知的本地 MCP 入口");

const sources = new Map([
  ["@modelcontextprotocol/sdk", createRequire(new URL("../../mcp/package.json", import.meta.url))],
  ["eslint", createRequire(new URL("../../client/package.json", import.meta.url))],
  ["zod", createRequire(new URL("../../server/package.json", import.meta.url))],
  ["pako", createRequire(new URL("pako/package.json", source))],
]);

/**
 * 仅映射已核验的外部包对直接依赖的引用，其他模块保持 Node 默认解析。
 * @param specifier 导入名称。
 * @param context 当前调用模块信息。
 * @param nextResolve 后续解析器。
 * @returns Node 模块的解析结果。
 */
function resolve(specifier, context, nextResolve) {
  if (context.parentURL?.startsWith(source.href)) {
    for (const [name, resolver] of sources) {
      if (specifier === name || specifier.startsWith(name + "/")) {
        const path = name === "pako"
          ? fileURLToPath(new URL("pako/index.js", source))
          : resolver.resolve(specifier);
        return { url: pathToFileURL(path).href, shortCircuit: true };
      }
    }
  }
  return nextResolve(specifier, context);
}

registerHooks({ resolve });
await import(new URL(targets.get(entry), source).href);
