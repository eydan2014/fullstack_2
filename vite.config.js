import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  base: "/",
  plugins: [react()],
  server: {
    proxy: {
      "^/api/v1/(auth|usuarios)(/|$)": "http://127.0.0.1:8081",
      "^/api/v1/historial(/|$)": "http://127.0.0.1:8083",
      "/api/v1": "http://127.0.0.1:8082",
    },
  },
  test: {
    maxWorkers: 1,
    environment: "jsdom",
    env: {
      VITE_NUTRIVIDA_API: "",
      VITE_NUTRIVIDA_MAPA_LAT: "",
      VITE_NUTRIVIDA_MAPA_LNG: "",
      VITE_NUTRIVIDA_MAPA_DIRECCION: "",
    },
    globals: true,
    setupFiles: "./src/test/setup.js",
    include: ["src/**/*.test.{js,jsx}"],
    reporters: ["default"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{js,jsx}"],
      exclude: ["src/main.jsx", "src/test/**", "src/**/*.test.{js,jsx}"],
      reporter: ["text", "html", "json-summary", "lcov"],
      reportsDirectory: "coverage",
    },
  },
});
