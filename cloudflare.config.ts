import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "cvbuildr",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-07",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      // Runtime-only secrets. Values are supplied via `.dev.vars` locally or
      // `wrangler secret put`/the dashboard in production; names only here.
      GOOGLE_API_KEY: bindings.secret(),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      HF_KEY: bindings.secret(),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
      NEXT_PUBLIC_SUPABASE_ANON_KEY: bindings.secret(),
      NEXT_PUBLIC_SUPABASE_URL: bindings.secret(),
      RAZOR_KEY: bindings.secret(),
      RAZOR_SECRET: bindings.secret(),
    },
  }),
});
