import { sql } from "drizzle-orm";
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";

// One row per person the Gateway has signed in here, keyed by `user.id`.
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

// A saved design: its settings and annotations as JSON, its images in R2.
export const designs = sqliteTable(
  "designs",
  {
    id: text("id").primaryKey(),
    // The Gateway's user id of the member who made it; every query filters by it.
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    settings: text("settings").notNull(),
    screenshotKey: text("screenshot_key").notNull(),
    backgroundKey: text("background_key"),
    thumbnailKey: text("thumbnail_key"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("designs_user_updated").on(table.userId, table.updatedAt)],
);
