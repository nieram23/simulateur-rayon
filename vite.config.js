import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { port: 888 },
  build: { chunkSizeWarningLimit: 1500 },
});
