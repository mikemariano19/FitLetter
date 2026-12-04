import { defineManifest } from "@crxjs/vite-plugin";
import { loadEnv } from "vite";
import pkg from "./package.json" with { type: "json" };

const env = loadEnv(process.env.NODE_ENV === "production" ? "production" : "development", process.cwd(), "");

export default defineManifest({
  manifest_version: 3,
  name: "LetterFit",
  description: "Score how well your resume fits a job post and draft an honest cover letter from it.",
  version: pkg.version,
  minimum_chrome_version: "116",
  ...(env.EXTENSION_KEY && { key: env.EXTENSION_KEY }),
  // NFR-9: only what's needed. LinkedIn and JobStreet hosts join with their parsers (milestone 5).
  permissions: ["sidePanel", "storage", "identity"],
  host_permissions: ["https://www.onlinejobs.ph/*"],
  content_scripts: [
    {
      matches: ["https://www.onlinejobs.ph/jobseekers/job/*"],
      js: ["src/content/onlinejobs.ts"],
      run_at: "document_idle",
    },
  ],
  action: { default_title: "Open LetterFit" },
  background: { service_worker: "src/background/service-worker.ts", type: "module" },
  side_panel: { default_path: "src/sidepanel/index.html" },
  oauth2: {
    client_id: env.VITE_GOOGLE_CLIENT_ID || "SET_VITE_GOOGLE_CLIENT_ID.apps.googleusercontent.com",
    scopes: [
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/userinfo.profile",
    ],
  },
});
