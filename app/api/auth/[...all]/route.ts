import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

// Mounted at /api/auth/* per
// https://www.better-auth.com/docs/integrations/next
export const { GET, POST } = toNextJsHandler(auth);
