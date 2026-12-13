import adapter from "@sveltejs/adapter-auto";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    sveltekit({
      compilerOptions: {
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
      },

      adapter: adapter(),
    }),
  ],
  server: {
    host: true,
    port:5173,
    proxy: {
      "/simulation": {
        target: "http://127.0.0.1:3000",
        changeOrigin: true,
      },
      "/auth": {
        target: "http://127.0.0.1:3000",
        changeOrigin: true,
      },
      "/scenarios": {
        target: "http://127.0.0.1:3000",
        changeOrigin: true,
      },
      "/users": {
        target: "http://127.0.0.1:3000",
        changeOrigin: true,
      },
      "/macro-sync": {
        target: "http://127.0.0.1:3000",
        changeOrigin: true,
      },
    },
  },
});
