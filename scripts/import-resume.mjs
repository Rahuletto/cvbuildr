#!/usr/bin/env node
/**
 * Seed/import Supabase `Resume` rows into Cloudflare D1.
 *
 * Prerequisites (user-supplied, never committed):
 *  1. Export the Supabase table as JSON, e.g. via Supabase dashboard
 *     (Table Editor -> export) or:
 *       curl "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/Resume?select=*" \
 *         -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY" \
 *         -H "Authorization: Bearer $NEXT_PUBLIC_SUPABASE_ANON_KEY" > resume-export.json
 *     Expected shape: [{ "uuid": "...", "data": {...}, "subscribed": true,
 *                        "subscribed_date": "2026-01-01T00:00:00Z" }, ...]
 *  2. Mapping file mapping.json: { "<oldUuid (Google sub)>": "<new Better Auth user id>" }
 *     The new id is obtained after the user signs in once on the Worker:
 *     GET /api/auth/get-session in their browser shows user.id.
 *
 * Usage:
 *   node scripts/import-resume.mjs resume-export.json mapping.json > import.sql
 *   # then apply (with CLOUDFLARE_API_TOKEN set, database id from cloudflare.config.ts):
 *   npx cf d1 query --database 2e5319de-d3d0-4819-9be0-96cc449e57a4 --file import.sql
 *   # or paste import.sql into the D1 console / wrangler d1 execute --remote.
 *
 * Rows whose uuid has no mapping are reported on stderr and skipped.
 * No data is invented: output depends solely on the supplied export.
 */
import { readFileSync } from "node:fs";

const [exportPath, mappingPath] = process.argv.slice(2);
if (!exportPath || !mappingPath) {
  console.error("usage: node scripts/import-resume.mjs <export.json> <mapping.json>");
  process.exit(2);
}

const rows = JSON.parse(readFileSync(exportPath, "utf8"));
const mapping = JSON.parse(readFileSync(mappingPath, "utf8"));

const esc = (s) => `'${String(s).replaceAll("'", "''")}'`;

let skipped = 0;
for (const row of rows) {
  const newUuid = mapping[row.uuid];
  if (!newUuid) {
    console.error(`skip: no mapping for uuid ${row.uuid}`);
    skipped++;
    continue;
  }
  const data = typeof row.data === "string" ? row.data : JSON.stringify(row.data ?? {});
  const subscribed = row.subscribed ? 1 : 0;
  const subscribedDate = row.subscribed_date ?? null;
  console.log(
    `INSERT INTO "Resume" (uuid, data, subscribed, subscribed_date) VALUES (${esc(newUuid)}, ${esc(data)}, ${subscribed}, ${subscribedDate ? esc(subscribedDate) : "NULL"}) ON CONFLICT(uuid) DO UPDATE SET data=excluded.data, subscribed=excluded.subscribed, subscribed_date=excluded.subscribed_date;`
  );
}
console.error(`done: ${rows.length - skipped} rows emitted, ${skipped} skipped`);
