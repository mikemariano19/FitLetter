// Dev-only: serves dev/preview.html with mocked chrome APIs. Not part of the extension build.
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: new URL("..", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1"),
  plugins: [react(), tailwindcss()],
  server: { port: 5199, strictPort: true },
});
