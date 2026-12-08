import { createFileRoute } from "@tanstack/react-router";
import { asMember } from "@/server/api";
import { listDesigns } from "@/server/designs";

// The caller's designs, last edited first.
export const Route = createFileRoute("/api/designs/")({
  server: {
    handlers: {
      GET: ({ request }: { request: Request }) =>
        asMember(request, async (user) =>
          Response.json({ designs: await listDesigns(user.id) }),
        ),
    },
  },
});
