/// <reference types="vitest" />
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => {
  if (
    command === "build" &&
    process.env.REQUIRE_VITE_API_BASE_URL === "true" &&
    !process.env.VITE_API_BASE_URL?.trim()
  ) {
    throw new Error(
      "Production build aborted: VITE_API_BASE_URL must be set when REQUIRE_VITE_API_BASE_URL=true.",
    );
  }

  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
        "@shared": path.resolve(__dirname, "../shared"),
      },
    },
    server: {
      port: 5173,
      // Allow serving shared/types and shared/sample-data from the monorepo root.
      fs: { allow: [".."] },
    },
    test: {
      environment: "jsdom",
      globals: false,
      include: ["src/**/*.test.{ts,tsx}"],
    },
  };
});
