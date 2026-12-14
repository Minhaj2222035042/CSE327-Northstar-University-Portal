import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.js";

export default defineConfig(config => mergeConfig(viteConfig(config), {
  test: {
    include: ["tests/*.test.js", "tests/components/**/*.test.jsx"],
    coverage: { include: ["src/**/*.{js,jsx}"], reporter: ["text", "html"] },
  },
}));
