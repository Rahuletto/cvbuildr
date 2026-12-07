import { NextResponse } from "next/server";
import { upsertResume } from "@/lib/resume-db";

export async function PATCH(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const uuid = searchParams.get("uuid");

    const requestData = await req.json();

    if (!uuid) {
      return NextResponse.json({ error: "UUID is required" }, { status: 400 });
    }

    await upsertResume(uuid, requestData);
    return NextResponse.json(requestData);
  } catch (err) {
    console.error("Error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
