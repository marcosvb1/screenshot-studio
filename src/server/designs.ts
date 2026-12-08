import { and, desc, eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { db } from "@/db";
import { designs, users } from "@/db/schema";
import { designSettings, titleInput, type DesignSettings } from "@/lib/design";

export const FILE_KINDS = ["screenshot", "background", "thumbnail"] as const;
export type FileKind = (typeof FILE_KINDS)[number];

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_BYTES: Record<FileKind, number> = {
  screenshot: 25 * 1024 * 1024,
  background: 25 * 1024 * 1024,
  thumbnail: 2 * 1024 * 1024,
};

class InputError extends Error {}

export const designIdInput = z.object({ id: z.string().uuid() }).strict();
export const renameInput = z
  .object({ id: z.string().uuid(), title: titleInput })
  .strict();

export interface DesignSummary {
  id: string;
  title: string;
  updatedAt: string;
  thumbnailUrl: string | null;
}

export interface Design extends DesignSummary {
  settings: DesignSettings;
  screenshotUrl: string;
  backgroundUrl: string | null;
}

/** What a save carries: files are new uploads; an absent one stays as it was. */
interface SaveInput {
  id?: string;
  title: string;
  settings: DesignSettings;
  screenshot?: File;
  background?: File;
  removeBackground?: boolean;
  thumbnail?: File;
}

/** Reads a save from a form: `id`, `title`, `settings` (JSON) and image files. */
export function parseSaveForm(form: FormData): SaveInput {
  const id = form.get("id");
  const title = titleInput.safeParse(form.get("title"));
  if (!title.success) throw new InputError("Give the design a title");
  let settings: DesignSettings;
  try {
    settings = designSettings.parse(JSON.parse(String(form.get("settings"))));
  } catch {
    throw new InputError("The design's settings are not valid");
  }
  const file = (name: FileKind) => {
    const value = form.get(name);
    if (value === null || value === "") return undefined;
    if (!(value instanceof File))
      throw new InputError(`${name} must be a file`);
    checkImage(name, value);
    return value;
  };
  return {
    id: typeof id === "string" && id ? z.string().uuid().parse(id) : undefined,
    title: title.data,
    settings,
    screenshot: file("screenshot"),
    background: file("background"),
    removeBackground: form.get("removeBackground") === "1",
    thumbnail: file("thumbnail"),
  };
}

function checkImage(kind: FileKind, file: File) {
  if (!IMAGE_TYPES.includes(file.type)) {
    throw new InputError("Use a PNG, JPG, WEBP or GIF image");
  }
  if (file.size > MAX_BYTES[kind]) {
    throw new InputError(
      `Images can be up to ${MAX_BYTES[kind] / 1024 / 1024} MB`,
    );
  }
}

/** Records the member on first sight, with the email the Gateway gave. */
async function rememberUser(user: { id: string; email: string }) {
  await db
    .insert(users)
    .values({ id: user.id, email: user.email })
    .onConflictDoUpdate({ target: users.id, set: { email: user.email } });
}

type Row = typeof designs.$inferSelect;

function fileUrl(row: Pick<Row, "id" | "updatedAt">, kind: FileKind) {
  return `/api/designs/${row.id}/files/${kind}?v=${encodeURIComponent(row.updatedAt)}`;
}

function summary(row: Row): DesignSummary {
  return {
    id: row.id,
    title: row.title,
    updatedAt: row.updatedAt,
    thumbnailUrl: row.thumbnailKey ? fileUrl(row, "thumbnail") : null,
  };
}

function full(row: Row): Design {
  return {
    ...summary(row),
    settings: designSettings.parse(JSON.parse(row.settings)),
    screenshotUrl: fileUrl(row, "screenshot"),
    backgroundUrl: row.backgroundKey ? fileUrl(row, "background") : null,
  };
}

async function findRow(userId: string, id: string): Promise<Row | null> {
  const [row] = await db
    .select()
    .from(designs)
    .where(and(eq(designs.id, id), eq(designs.userId, userId)));
  return row ?? null;
}

/** The member's designs, last edited first. */
export async function listDesigns(userId: string): Promise<DesignSummary[]> {
  const rows = await db
    .select()
    .from(designs)
    .where(eq(designs.userId, userId))
    .orderBy(desc(designs.updatedAt), desc(designs.id));
  return rows.map(summary);
}

/** The member's design, or null when no design of theirs has the id. */
export async function getDesign(userId: string, id: string) {
  const row = await findRow(userId, id);
  return row ? full(row) : null;
}

async function put(designId: string, kind: FileKind, file: File) {
  const key = `${designId}/${kind}/${crypto.randomUUID()}`;
  await env.files.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type },
  });
  return key;
}

/**
 * Creates the design when `id` is absent, else updates the member's own.
 * New images go to R2 first, then the row points at them, then the images
 * they replaced are deleted. Null when the id is someone else's or unknown.
 */
export async function saveDesign(
  user: { id: string; email: string },
  input: SaveInput,
): Promise<Design | null> {
  const now = new Date().toISOString();
  const settings = JSON.stringify(input.settings);
  if (!input.id) {
    if (!input.screenshot) throw new InputError("Add a screenshot first");
    await rememberUser(user);
    const id = crypto.randomUUID();
    const row: Row = {
      id,
      userId: user.id,
      title: input.title,
      settings,
      screenshotKey: await put(id, "screenshot", input.screenshot),
      backgroundKey: input.background
        ? await put(id, "background", input.background)
        : null,
      thumbnailKey: input.thumbnail
        ? await put(id, "thumbnail", input.thumbnail)
        : null,
      createdAt: now,
      updatedAt: now,
    };
    await db.insert(designs).values(row);
    return full(row);
  }

  const existing = await findRow(user.id, input.id);
  if (!existing) return null;
  const change: Partial<Row> = { title: input.title, settings, updatedAt: now };
  if (input.screenshot) {
    change.screenshotKey = await put(
      existing.id,
      "screenshot",
      input.screenshot,
    );
  }
  if (input.background) {
    change.backgroundKey = await put(
      existing.id,
      "background",
      input.background,
    );
  } else if (input.removeBackground) {
    change.backgroundKey = null;
  }
  if (input.thumbnail) {
    change.thumbnailKey = await put(existing.id, "thumbnail", input.thumbnail);
  }
  const [row] = await db
    .update(designs)
    .set(change)
    .where(and(eq(designs.id, existing.id), eq(designs.userId, user.id)))
    .returning();
  const replaced = (["screenshotKey", "backgroundKey", "thumbnailKey"] as const)
    .filter((field) => field in change && existing[field] !== change[field])
    .map((field) => existing[field])
    .filter((key): key is string => Boolean(key));
  if (replaced.length) await env.files.delete(replaced);
  return row ? full(row) : null;
}

export async function renameDesign(
  userId: string,
  { id, title }: z.infer<typeof renameInput>,
): Promise<DesignSummary | null> {
  const [row] = await db
    .update(designs)
    // A new title is not an edit of the picture: the order stays.
    .set({ title })
    .where(and(eq(designs.id, id), eq(designs.userId, userId)))
    .returning();
  return row ? summary(row) : null;
}

/** Deletes the design and its images; null when it isn't the member's. */
export async function deleteDesign(
  userId: string,
  { id }: z.infer<typeof designIdInput>,
): Promise<{ id: string } | null> {
  const [row] = await db
    .delete(designs)
    .where(and(eq(designs.id, id), eq(designs.userId, userId)))
    .returning();
  if (!row) return null;
  const keys = [row.screenshotKey, row.backgroundKey, row.thumbnailKey].filter(
    (key): key is string => Boolean(key),
  );
  await env.files.delete(keys);
  return { id: row.id };
}

/** One of the design's images, or null when it isn't the member's. */
export async function readFile(userId: string, id: string, kind: FileKind) {
  const row = await findRow(userId, id);
  if (!row) return null;
  const key = {
    screenshot: row.screenshotKey,
    background: row.backgroundKey,
    thumbnail: row.thumbnailKey,
  }[kind];
  return key ? env.files.get(key) : null;
}
