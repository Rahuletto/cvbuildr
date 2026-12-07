import { betterAuth } from "better-auth";

// Better Auth instance (stateless: no `database` configured, so Better Auth
// auto-enables signed-cookie sessions per
// https://www.better-auth.com/docs/concepts/session-management#stateless-session-management).
// This mirrors the previous next-auth JWT-session setup (no adapter).
// Env is read from process.env (Workers nodejs_compat populates it from
// bindings/secrets — https://www.better-auth.com/docs/guides/cloudflare).
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  // Google sign-in is omitted (server degrades gracefully) when its
  // credentials are absent at runtime instead of throwing at module scope.
  ...(googleClientId && googleClientSecret
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        },
      }
    : {}),
  advanced: {
    ipAddress: {
      // Workers requests don't carry X-Forwarded-For; read CF-Connecting-IP.
      ipAddressHeaders: ["cf-connecting-ip"],
    },
  },
});
