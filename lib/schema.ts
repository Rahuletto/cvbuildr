import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// App data table migrated from Supabase `Resume` (uuid PK, data jsonb,
// subscribed bool, subscribed_date timestamptz) to Cloudflare D1 (SQLite).
// `data` stores the serialized ResumeForm JSON exactly as the Supabase
// jsonb column did.
export const resume = sqliteTable("Resume", {
  uuid: text("uuid").primaryKey(),
  data: text("data").notNull(),
  subscribed: integer("subscribed", { mode: "boolean" })
    .notNull()
    .default(false),
  subscribedDate: text("subscribed_date"),
});
