import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";
import { codeInspectorPlugin } from "code-inspector-plugin";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";

/**
 * 补齐 misans-vf 样式表缺失的可变字重声明，避免浏览器将 500/600 退化为伪粗体。
 * @returns Vite CSS 转换插件。
 */
function misansVariableWeightPlugin(): Plugin {
  return {
    name: "nubbi:misans-vf-weight",
    enforce: "pre",
    transform(code, id) {
      const normalized = id.split("?")[0].replaceAll("\\", "/");
      if (!normalized.endsWith("/misans-vf/lib/MiSans.min.css")) return null;
      return {
        code: code.replaceAll(
          'font-family:"MiSans";',
          'font-family:"MiSans VF";font-weight:100 900;font-style:normal;',
        ),
        map: null,
      };
    },
  };
}

export default defineConfig({
  plugins: [
    misansVariableWeightPlugin(),
    tailwindcss(),
    codeInspectorPlugin({
      bundler: "vite",
      importClient: "file",
      injectTo: path.resolve(import.meta.dirname, "./src/main.tsx"),
      skipSnippets: ["htmlScript"],
    }),
    react(),
  ],
  build: {
    chunkSizeWarningLimit: 2000,
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "@shared": path.resolve(import.meta.dirname, "../shared"),
      "simple-peer": "simple-peer/simplepeer.min.js",
    },
    // 强制 react / react-dom 解析到同一个副本，避免 better-auth 等依赖
    // 通过 peer 解析到 store 里的 react@19 副本，造成双 React 导致 hooks 失效
    dedupe: ["react", "react-dom"],
  },
});
