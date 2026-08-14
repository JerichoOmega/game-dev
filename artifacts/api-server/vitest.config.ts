import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    // No transform needed — we import .js extensions that match compiled output
    // but Vitest resolves .ts sources when running directly.
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    // Run tests serially to avoid store-singleton conflicts across files
    pool: "forks",
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
  },
  resolve: {
    // Allow .js extensions to resolve to .ts files (ESM interop)
    extensionAlias: {
      ".js": [".ts", ".js"],
    },
    conditions: ["workspace", "import", "module", "browser", "default"],
  },
});
