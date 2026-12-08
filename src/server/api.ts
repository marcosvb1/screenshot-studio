import { getEveryAppUser, type EveryAppUser } from "@every-app/sdk/server";
import { env } from "cloudflare:workers";

/**
 * Runs a JSON API handler as the member who called. The Gateway refuses
 * anyone it hasn't signed in before the Worker sees the request; the check
 * here keeps a route safe should it ever be made public.
 */
export async function asMember(
  request: Request,
  handle: (user: EveryAppUser) => Promise<Response>,
): Promise<Response> {
  const user = await getEveryAppUser(request, env);
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });
  return handle(user);
}

export const notFound = () =>
  Response.json({ error: "No design with that id" }, { status: 404 });

export const badRequest = (message: string) =>
  Response.json({ error: message }, { status: 400 });
