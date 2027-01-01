import { defineManifest } from "@crxjs/vite-plugin";
import { loadEnv } from "vite";
import pkg from "./package.json" with { type: "json" };

const env = loadEnv(process.env.NODE_ENV === "production" ? "production" : "development", process.cwd(), "");

export default defineManifest({
  manifest_version: 3,
  name: "FitLetter",
  description: "Score how well your resume fits a job post and draft an honest cover letter from it.",
  version: pkg.version,
  minimum_chrome_version: "116",
  // Placeholder mark until the brand assets arrive: replace the files in public/icons, same names and sizes.
  icons: { 16: "icons/icon-16.png", 32: "icons/icon-32.png", 48: "icons/icon-48.png", 128: "icons/icon-128.png" },
  // The backend serves the home page, privacy policy and terms.
  ...(env.VITE_API_URL?.startsWith("https://") && { homepage_url: env.VITE_API_URL.replace(/\/$/, "") }),
  ...(env.EXTENSION_KEY && { key: env.EXTENSION_KEY }),
  // NFR-9: only what's needed: the three job sites (SEC-1: read only when the panel asks).
  // alarms + notifications: follow-up and interview reminders, which the user can turn off in Settings.
  // activeTab + scripting: read a job on any other site, only after the user clicks the icon there. No install warning.
  permissions: ["sidePanel", "storage", "identity", "alarms", "notifications", "activeTab", "scripting"],
  host_permissions: ["https://www.onlinejobs.ph/*", "https://ph.jobstreet.com/*", "https://www.linkedin.com/*"],
  content_scripts: [
    {
      // JobStreet and LinkedIn open jobs without reloading (e.g. feed → Jobs), so the reader
      // loads site-wide there and only answers, on job pages, when the panel asks.
      // floating.ts adds the FitLetter logo on job pages; on OnlineJobs.ph the wider match keeps an open panel through applying.
      matches: ["https://www.onlinejobs.ph/jobseekers/*", "https://ph.jobstreet.com/*", "https://www.linkedin.com/*"],
      js: ["src/content/reader.ts", "src/content/floating.ts"],
      run_at: "document_idle",
    },
  ],
  action: {
    default_title: "Open FitLetter",
    default_icon: { 16: "icons/action-16.png", 24: "icons/action-24.png", 32: "icons/action-32.png" },
  },
  background: { service_worker: "src/background/service-worker.ts", type: "module" },
  // The floating panel is this page in a frame, allowed on the three job sites only.
  web_accessible_resources: [
    { resources: ["src/sidepanel/index.html"], matches: ["https://www.onlinejobs.ph/*", "https://ph.jobstreet.com/*", "https://www.linkedin.com/*"] },
  ],
  side_panel: { default_path: "src/sidepanel/index.html" },
  oauth2: {
    client_id: env.VITE_GOOGLE_CLIENT_ID || "SET_VITE_GOOGLE_CLIENT_ID.apps.googleusercontent.com",
    scopes: [
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/userinfo.profile",
    ],
  },
});
