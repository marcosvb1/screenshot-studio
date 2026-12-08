import { defineEveryApp } from "@every-app/sdk";

// defineEveryApp types the manifest. The Gateway keeps it; the Worker gets
// the bindings it lists (env.DB, env.files), never the file.
export default defineEveryApp({
  id: "screenshot-studio",
  name: "Screenshot Studio",
  description:
    "Turn screenshots into polished images with backgrounds, frames, text, drawings and stickers, sized for where you post them.",
  icon: "/icon.svg",
  access: "everyone",
  resources: {
    d1: ["DB"],
    // Each saved design's screenshot, uploaded background and thumbnail.
    r2: ["files"],
  },
});
