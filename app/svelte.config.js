// Tauri has no Node.js server, so the page is a static single-page app (adapter-static with a fallback).
import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({ fallback: "index.html" }),
    // The shared Fuwa code lives next to this app: Documents\fuwa-core (see its README).
    alias: { "@fuwa/core": "../../fuwa-core/src" },
    // The page may only load its own bundled files and talks to nothing on the network.
    csp: {
      mode: "hash",
      directives: {
        "default-src": ["self"],
        "script-src": ["self"],
        "style-src": ["self", "unsafe-inline"],
        "img-src": ["self", "data:", "blob:"],
        "font-src": ["self", "data:"],
        "connect-src": ["self", "ipc:", "http://ipc.localhost"],
        "object-src": ["none"],
        "base-uri": ["self"],
        "form-action": ["none"],
      },
    },
  },
};

export default config;
