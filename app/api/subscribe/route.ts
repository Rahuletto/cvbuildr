import { NextResponse } from "next/server";
import { markSubscribed } from "@/lib/resume-db";

// Marks the caller's Resume row subscribed (replaces the former direct
// Supabase client update in app/pricing/Payment.tsx). Body: { uuid }.
export async function POST(req: Request) {
  try {
    const { uuid } = (await req.json()) as { uuid?: string };
    if (!uuid) {
      return NextResponse.json({ error: "UUID is required" }, { status: 400 });
    }
    await markSubscribed(uuid);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err) {
    console.error("Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
