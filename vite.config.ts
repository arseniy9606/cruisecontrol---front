import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const https = mode === "lan" ? {
    key: readFileSync("certs/lan.key"),
    cert: readFileSync("certs/lan.crt"),
  } : undefined;
  const proxy: Record<string, ProxyOptions> = {
    "^/api(?:/|$)": {
      target: env.API_TARGET || "http://127.0.0.1:8086",
      changeOrigin: true,
      configure(server) {
        server.on("proxyRes", (response) => {
          response.headers["cache-control"] = "no-store";
        });
      },
    },
    "^/s3/": {
      target: env.S3_TARGET || "http://127.0.0.1:9300",
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/s3/, ""),
    },
  };

  return {
    plugins: [react()],
    base: mode === "pages" ? "/cruisecontrol---front/" : "/",
    server: { port: 3000, strictPort: true, host: https ? "0.0.0.0" : "127.0.0.1", https, proxy },
    preview: { port: 3000, strictPort: true, host: https ? "0.0.0.0" : "127.0.0.1", https, proxy },
  };
});
