import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [vue()],
  build: { copyPublicDir: !isSsrBuild },
  server: {
    fs: {
      strict: true,
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/server/**", "**/content/**"],
    },
  },
}));
