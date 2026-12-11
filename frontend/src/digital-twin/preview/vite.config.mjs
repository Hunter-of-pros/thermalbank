import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: currentDir,
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(currentDir, "../.."),
      "@shared": path.resolve(currentDir, "../../../../shared"),
    },
  },
  server: {
    port: 5173,
    fs: {
      allow: [path.resolve(currentDir, "../../../..")],
    },
  },
});
