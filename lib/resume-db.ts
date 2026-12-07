import { drizzle } from "drizzle-orm/d1";
import { eq } from "drizzle-orm";
import { resume } from "./schema";

// Cloudflare D1 access for route handlers (Workers runtime).
// `cloudflare:workers` is imported dynamically (webpackIgnore) so the
// legacy `next build` webpack pass does not try to resolve the Workers-only
// module; vinext/@cloudflare/vite-plugin resolves it at Worker runtime.
// Docs: https://orm.drizzle.team/docs/sqlite/connect-cloudflare-d1
//       https://www.better-auth.com/docs/guides/cloudflare
type D1Env = { DB: Parameters<typeof drizzle>[0] };

let cachedDb: ReturnType<typeof drizzle> | null = null;
let ensured: Promise<void> | null = null;

async function getDb() {
  if (cachedDb) return cachedDb;
  // Variable specifier: keeps TS from resolving the Workers-only module
  // in non-Workers type checks; runtime resolves the builtin scheme.
  const spec = "cloudflare:workers";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mod: any = await import(/* webpackIgnore: true */ spec);
  const env = mod.env as D1Env;
  if (!env?.DB) {
    throw new Error("D1 binding DB is not available in this runtime");
  }
  cachedDb = drizzle(env.DB);
  return cachedDb;
}

async function ensureTable() {
  if (!ensured) {
    ensured = (async () => {
      const db = await getDb();
      // Belt-and-braces alongside migrations/0001_resume.sql (applied via
      // `cf d1 migrations apply`): fresh databases self-provision.
      await db.run(
        `CREATE TABLE IF NOT EXISTS "Resume" (
           uuid TEXT PRIMARY KEY,
           data TEXT NOT NULL,
           subscribed INTEGER NOT NULL DEFAULT 0,
           subscribed_date TEXT
         )`
      );
    })();
  }
  return ensured;
}

export async function getResumeRow(uuid: string) {
  await ensureTable();
  const db = await getDb();
  const rows = await db
    .select()
    .from(resume)
    .where(eq(resume.uuid, uuid))
    .limit(1);
  return rows[0] ?? null;
}

export async function upsertResume(uuid: string, data: unknown) {
  await ensureTable();
  const db = await getDb();
  const serialized = JSON.stringify(data);
  await db
    .insert(resume)
    .values({ uuid, data: serialized })
    .onConflictDoUpdate({
      target: resume.uuid,
      set: { data: serialized },
    });
}

export async function isSubscribed(uuid: string | null | undefined) {
  if (!uuid) return false;
  const row = await getResumeRow(uuid);
  return !!row?.subscribed;
}

export async function markSubscribed(uuid: string) {
  await ensureTable();
  const db = await getDb();
  const now = new Date().toISOString();
  await db
    .insert(resume)
    .values({ uuid, data: "{}", subscribed: true, subscribedDate: now })
    .onConflictDoUpdate({
      target: resume.uuid,
      set: { subscribed: true, subscribedDate: now },
    });
}
