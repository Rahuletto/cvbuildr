import { NextResponse } from "next/server";
import { getResumeRow } from "@/lib/resume-db";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const uuid = searchParams.get("uuid");

    if (!uuid) {
      return NextResponse.json({ error: "UUID is required" }, { status: 400 });
    }

    const row = await getResumeRow(uuid);

    if (!row) {
      return NextResponse.json(
        { error: "No data found for the given uuid" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { ...JSON.parse(row.data), subscribed: row.subscribed },
      { status: 200 }
    );
  } catch (error) {
    console.error("Internal server error: ", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
