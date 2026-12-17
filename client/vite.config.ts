import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";
import { codeInspectorPlugin } from "code-inspector-plugin";
import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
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
