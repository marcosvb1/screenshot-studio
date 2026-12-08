import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/client/components/AppShell";
import { DesignsLink } from "@/client/components/DesignsLink";
import { EmptyState } from "@/client/components/EmptyState";
import { Editor } from "@/client/editor/Editor";
import { getDesign } from "@/serverFunctions/designs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// The editor draws on a canvas, so it renders in the browser only.
export const Route = createFileRoute("/designs/$designId")({
  ssr: false,
  // Always the saved version: a cached copy would reopen an older design.
  gcTime: 0,
  shouldReload: true,
  loader: ({ params }) =>
    UUID.test(params.designId)
      ? getDesign({ data: { id: params.designId } })
      : null,
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.title} · Screenshot Studio`
          : "Screenshot Studio",
      },
    ],
  }),
  component: DesignPage,
});

function DesignPage() {
  const design = Route.useLoaderData();
  return (
    <AppShell nav={<DesignsLink />} wide>
      {design ? (
        <Editor key={`${design.id}:${design.updatedAt}`} design={design} />
      ) : (
        <div data-testid="design-not-found">
          <EmptyState
            kind="error"
            title="Design not found"
            action={<DesignsLink button />}
          />
        </div>
      )}
    </AppShell>
  );
}
