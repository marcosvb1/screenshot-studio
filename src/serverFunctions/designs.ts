import { createServerFn } from "@tanstack/react-start";
import { ensureUserMiddleware } from "@every-app/sdk/tanstack-start";
import * as designs from "@/server/designs";

// Each server function runs behind ensureUserMiddleware: `context.user` is
// the member the Gateway signed in, and every query takes their id.
export const getDesigns = createServerFn()
  .middleware([ensureUserMiddleware])
  .handler(({ context }) => designs.listDesigns(context.user.id));

export const getDesign = createServerFn()
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => designs.designIdInput.parse(data))
  .handler(({ data, context }) => designs.getDesign(context.user.id, data.id));

export const saveDesign = createServerFn({ method: "POST" })
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error("Expected a form");
    return data;
  })
  .handler(async ({ data, context }) => {
    const input = designs.parseSaveForm(data);
    const design = await designs.saveDesign(context.user, input);
    if (!design) throw new Error("This design no longer exists");
    return design;
  });

export const renameDesign = createServerFn({ method: "POST" })
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => designs.renameInput.parse(data))
  .handler(async ({ data, context }) => {
    const design = await designs.renameDesign(context.user.id, data);
    if (!design) throw new Error("This design no longer exists");
    return design;
  });

export const deleteDesign = createServerFn({ method: "POST" })
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => designs.designIdInput.parse(data))
  .handler(({ data, context }) => designs.deleteDesign(context.user.id, data));
