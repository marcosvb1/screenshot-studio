import { Link } from "@tanstack/react-router";
import { Button } from "@/client/components/ui/button";

/** The way to the list of designs: a link in the bar, or a button on a page. */
export function DesignsLink({ button = false }: { button?: boolean }) {
  if (button) {
    return (
      <Button variant="outline" nativeButton={false} render={<Link to="/" />}>
        Your designs
      </Button>
    );
  }
  return (
    <Link
      to="/"
      className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      Designs
    </Link>
  );
}
