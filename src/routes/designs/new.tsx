import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/client/components/AppShell";
import { DesignsLink } from "@/client/components/DesignsLink";
import { Editor } from "@/client/editor/Editor";

// The editor draws on a canvas, so it renders in the browser only.
export const Route = createFileRoute("/designs/new")({
  ssr: false,
  head: () => ({ meta: [{ title: "New design · Screenshot Studio" }] }),
  component: () => (
    <AppShell nav={<DesignsLink />} wide>
      <Editor design={null} />
    </AppShell>
  ),
});
