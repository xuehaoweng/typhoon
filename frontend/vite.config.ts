import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const certPath = resolve("certs/dev-cert.pem");
const keyPath = resolve("certs/dev-key.pem");

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, resolve("."), "");
  const https =
    env.VITE_DEV_HTTPS === "true" && existsSync(certPath) && existsSync(keyPath)
      ? {
          cert: readFileSync(certPath),
          key: readFileSync(keyPath)
        }
      : undefined;

  return {
    root: "frontend",
    envDir: resolve("."),
    plugins: [react()],
    server: {
      https,
      proxy: {
        "/api": env.VITE_API_TARGET ?? "http://127.0.0.1:8000"
      }
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: []
    }
  };
});
