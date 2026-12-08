import { createFileRoute } from "@tanstack/react-router";
import { asMember, notFound } from "@/server/api";
import { FILE_KINDS, readFile, type FileKind } from "@/server/designs";

// A design's screenshot, uploaded background or thumbnail, for its owner only.
export const Route = createFileRoute("/api/designs/$designId/files/$kind")({
  server: {
    handlers: {
      GET: ({
        request,
        params,
      }: {
        request: Request;
        params: { designId: string; kind: string };
      }) =>
        asMember(request, async (user) => {
          if (!FILE_KINDS.includes(params.kind as FileKind)) return notFound();
          const object = await readFile(
            user.id,
            params.designId,
            params.kind as FileKind,
          );
          if (!object) return notFound();
          return new Response(object.body, {
            headers: {
              "content-type":
                object.httpMetadata?.contentType ?? "application/octet-stream",
              "content-length": String(object.size),
              // The address changes with every save (?v=), so a copy keeps.
              "cache-control": "private, max-age=31536000, immutable",
              "x-content-type-options": "nosniff",
              "content-security-policy": "default-src 'none'; sandbox",
            },
          });
        }),
    },
  },
});
