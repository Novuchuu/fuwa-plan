import { defineConfig } from "vite";
import { sveltekit } from "@sveltejs/kit/vite";
// @ts-expect-error type error without @types/node package
import process from "node:process";
// @ts-expect-error type error without @types/node package
import { readFileSync } from "node:fs";

/* The app's version, from package.json, for Settings. */
const version = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;
const host = process.env.TAURI_DEV_HOST;

export default defineConfig(({ mode }) => ({
  plugins: [sveltekit()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  resolve: {
    // fuwa-core (next to this app) uses these too: always this app's copy, so there is one Svelte and one Tauri.
    dedupe: ["svelte", "@tauri-apps/api", "@tauri-apps/plugin-notification", "@tauri-apps/plugin-haptics", "@tauri-apps/plugin-clipboard-manager", "@tauri-apps/plugin-dialog"],
    conditions: mode === "test" ? ["browser"] : undefined,
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts"],
  },
  clearScreen: false,
  // Port 1430, so Fuwa Plan and Fuwa Focus (1420) can run side by side while working on them.
  server: {
    port: 1430,
    strictPort: true,
    host: host || "127.0.0.1",
    hmr: host ? { protocol: "ws", host, port: 1431 } : undefined,
    fs: { allow: ["..", "../../fuwa-core"] },
    watch: { ignored: ["**/src-tauri/**"] },
  },
}));
