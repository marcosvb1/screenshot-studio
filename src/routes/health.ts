import { createFileRoute } from "@tanstack/react-router";

// For an uptime monitor with a personal access token. Private, like every route.
export const Route = createFileRoute("/health")({
  server: {
    handlers: {
      GET: () => Response.json({ ok: true }),
    },
  },
});
