// The app's tools for AI clients. The Gateway serves them at /mcp and calls
// each with the signed-in member; every one works on that member's designs only.
import { ToolError, defineTools } from "@every-app/sdk/server";
import { z } from "zod";
import * as designs from "@/server/designs";

export const tools = defineTools(
  {
    list_designs: {
      description:
        "List the member's saved screenshot designs, last edited first, with id, title and when each was last edited.",
      risk: "read",
      input: z.object({}).strict(),
      handler: async (_input, { user }) =>
        (await designs.listDesigns(user.id)).map(
          ({ id, title, updatedAt }) => ({
            id,
            title,
            updatedAt,
          }),
        ),
    },
    rename_design: {
      description: "Give one of the member's designs a new title.",
      risk: "write",
      idempotent: true,
      input: designs.renameInput,
      handler: async (input, { user }) =>
        (await designs.renameDesign(user.id, input)) ??
        raise("No design with that id"),
    },
    delete_design: {
      description:
        "Delete one of the member's designs and its images for good.",
      risk: "write",
      destructive: true,
      input: designs.designIdInput,
      handler: async (input, { user }) =>
        (await designs.deleteDesign(user.id, input)) ??
        raise("No design with that id"),
    },
  },
  {
    instructions:
      "Never guess design ids: call list_designs first when an id isn't already known.",
  },
);

function raise(message: string): never {
  throw new ToolError(message);
}
