import { crx } from "@crxjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import manifest from "./manifest.config.ts";

export default defineConfig({
  plugins: [react(), tailwindcss(), crx({ manifest })],
  // Bind to IPv4 on a fixed port: on Windows, "localhost" can bind IPv6 only, which Chrome may not reach.
  server: { host: "127.0.0.1", port: 5173, strictPort: true, cors: { origin: [/chrome-extension:\/\//] } },
});
