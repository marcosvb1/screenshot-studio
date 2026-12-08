import { createFileRoute } from "@tanstack/react-router";
import { titleInput } from "@/lib/design";
import { asMember, badRequest, notFound } from "@/server/api";
import { deleteDesign, getDesign, renameDesign } from "@/server/designs";

type Args = { request: Request; params: { designId: string } };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// One of the caller's designs: read it, rename it, delete it. Another
// member's design is a 404, the same as one that doesn't exist.
export const Route = createFileRoute("/api/designs/$designId/")({
  server: {
    handlers: {
      GET: ({ request, params }: Args) =>
        asMember(request, async (user) => {
          if (!uuid.test(params.designId)) return notFound();
          const design = await getDesign(user.id, params.designId);
          return design ? Response.json(design) : notFound();
        }),
      PATCH: ({ request, params }: Args) =>
        asMember(request, async (user) => {
          if (!uuid.test(params.designId)) return notFound();
          const body: unknown = await request.json().catch(() => null);
          const title = titleInput.safeParse(
            body && typeof body === "object" && "title" in body
              ? body.title
              : undefined,
          );
          if (!title.success) return badRequest("Give the design a title");
          const design = await renameDesign(user.id, {
            id: params.designId,
            title: title.data,
          });
          return design ? Response.json(design) : notFound();
        }),
      DELETE: ({ request, params }: Args) =>
        asMember(request, async (user) => {
          if (!uuid.test(params.designId)) return notFound();
          const deleted = await deleteDesign(user.id, { id: params.designId });
          return deleted ? new Response(null, { status: 204 }) : notFound();
        }),
    },
  },
});
