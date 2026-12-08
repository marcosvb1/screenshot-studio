import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ImageIcon, MoreHorizontal, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/client/components/AppShell";
import { ConfirmDialog } from "@/client/components/ConfirmDialog";
import { DesignsLink } from "@/client/components/DesignsLink";
import { EmptyState } from "@/client/components/EmptyState";
import { PageHeader } from "@/client/components/PageHeader";
import { Button } from "@/client/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/client/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/client/components/ui/dropdown-menu";
import { Input } from "@/client/components/ui/input";
import { TITLE_MAX } from "@/lib/design";
import type { DesignSummary } from "@/server/designs";
import {
  deleteDesign,
  getDesigns,
  renameDesign,
} from "@/serverFunctions/designs";

export const Route = createFileRoute("/")({
  loader: () => getDesigns(),
  gcTime: 0,
  shouldReload: true,
  head: () => ({ meta: [{ title: "Screenshot Studio" }] }),
  component: Designs,
});

function NewDesignButton() {
  return (
    <Button
      data-testid="new-design"
      nativeButton={false}
      render={<Link to="/designs/new" />}
    >
      <Plus aria-hidden />
      New design
    </Button>
  );
}

function Designs() {
  const designs = Route.useLoaderData();
  const router = useRouter();
  const [renaming, setRenaming] = useState<DesignSummary | null>(null);
  const [deleting, setDeleting] = useState<DesignSummary | null>(null);
  const [pending, setPending] = useState(false);

  async function run(work: () => Promise<unknown>, done: () => void) {
    setPending(true);
    try {
      await work();
      await router.invalidate();
      done();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That didn't work.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AppShell nav={<DesignsLink />} wide>
      <PageHeader
        title="Designs"
        actions={designs.length ? <NewDesignButton /> : null}
      />
      {designs.length === 0 ? (
        <div data-testid="designs-empty">
          <EmptyState
            icon={ImageIcon}
            title="No designs yet"
            description="Saved designs appear here."
            action={<NewDesignButton />}
          />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {designs.map((design) => (
            <li
              key={design.id}
              data-testid="design-card"
              className="overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xs"
            >
              <Link
                to="/designs/$designId"
                params={{ designId: design.id }}
                data-testid="design-open"
                className="block"
              >
                <div className="flex aspect-[16/10] items-center justify-center bg-muted">
                  {design.thumbnailUrl ? (
                    <img
                      data-testid="design-thumbnail"
                      src={design.thumbnailUrl}
                      alt=""
                      className="size-full object-contain"
                    />
                  ) : (
                    <ImageIcon
                      className="size-8 text-muted-foreground"
                      aria-hidden
                    />
                  )}
                </div>
              </Link>
              <div className="flex items-start justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <p
                    data-testid="design-title"
                    className="truncate font-medium"
                  >
                    {design.title}
                  </p>
                  <p
                    data-testid="design-edited"
                    className="text-xs text-muted-foreground"
                  >
                    <time
                      dateTime={design.updatedAt}
                      title={new Date(design.updatedAt).toLocaleString()}
                    >
                      Edited {timeAgo(design.updatedAt)}
                    </time>
                  </p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Actions for ${design.title}`}
                        data-testid="design-menu"
                      />
                    }
                  >
                    <MoreHorizontal aria-hidden />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setRenaming(design)}>
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => setDeleting(design)}
                    >
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </li>
          ))}
        </ul>
      )}
      {renaming ? (
        <RenameDialog
          design={renaming}
          pending={pending}
          onClose={() => setRenaming(null)}
          onRename={(title) =>
            run(
              () => renameDesign({ data: { id: renaming.id, title } }),
              () => setRenaming(null),
            )
          }
        />
      ) : null}
      {deleting ? (
        <ConfirmDialog
          title={`Delete “${deleting.title}”?`}
          confirmLabel="Delete"
          destructive
          pending={pending}
          onClose={() => setDeleting(null)}
          onConfirm={() =>
            run(
              () => deleteDesign({ data: { id: deleting.id } }),
              () => setDeleting(null),
            )
          }
        >
          The design and its images are deleted for good.
        </ConfirmDialog>
      ) : null}
    </AppShell>
  );
}

function RenameDialog({
  design,
  pending,
  onClose,
  onRename,
}: {
  design: DesignSummary;
  pending: boolean;
  onClose: () => void;
  onRename: (title: string) => void;
}) {
  const [title, setTitle] = useState(design.title);
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (title.trim()) onRename(title.trim());
          }}
        >
          <DialogHeader>
            <DialogTitle>Rename design</DialogTitle>
          </DialogHeader>
          <Input
            aria-label="Title"
            data-testid="rename-input"
            value={title}
            maxLength={TITLE_MAX}
            autoFocus
            onChange={(event) => setTitle(event.target.value)}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" pending={pending} disabled={!title.trim()}>
              Rename
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function timeAgo(iso: string) {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const units: [number, string][] = [
    [60 * 60 * 24 * 365, "year"],
    [60 * 60 * 24 * 30, "month"],
    [60 * 60 * 24, "day"],
    [60 * 60, "hour"],
    [60, "minute"],
  ];
  for (const [size, name] of units) {
    const n = Math.floor(seconds / size);
    if (n >= 1) return `${n} ${name}${n === 1 ? "" : "s"} ago`;
  }
  return "just now";
}
