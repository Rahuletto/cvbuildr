import { createAuthClient } from "better-auth/react";

// Same-origin client: auth handler is served by this app at /api/auth/*,
// so no baseURL is needed (https://www.better-auth.com/docs/installation).
export const authClient = createAuthClient({
  baseURL: process.env.BETTER_AUTH_URL,
});

export const { signIn, signOut, useSession } = authClient;
