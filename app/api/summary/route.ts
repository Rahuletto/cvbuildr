import { NextRequest } from "next/server";
import { aiChatCompletion } from "@/lib/ai-chat";

async function rewriteSummary(
  summary: string
): Promise<string | null> {
  const prompt = `
    Rewrite it and make it look like i wrote it, dont mention he or she say its I.
    Dont summarize, if possible make it longer but less than 450 characters and also add some more details and proofread and professional and make it excel at ATS systems.
    Make it as humanly sounding as possible, doesnt have to feel like AI wrote it, so be very humanly possible.
    Make it look professional and im aiming for FAANG jobs so keep it elegant and professional. make it look like i wrote it, dont mention he or she say its I. Should be first-person text.
    It should be looking like I wrote it, not you. Make it very very professional please, no humour its all should be professional as im aiming for FAANG. Dont make me to edit it, ill forget so dont give spaces for me to fill. DO NOT GIVE SPACES TO FILL, DO EVERYTHING ON YOUR OWN. Here is the text:
    Text: "${summary}"
    `;

  const response = await aiChatCompletion(prompt, {
    temperature: 0.8,
    maxTokens: 512,
  });

  if (response.ok) {
    return response.text || null;
  } else {
    console.error(`Error: ${response.status} - ${response.statusText}`);
    return (
      "Failed to rewrite with Error: " +
      response.status +
      " - " +
      response.statusText
    );
  }
}

// POST Handler for the Rewrite Summary Endpoint
export async function POST(req: NextRequest) {
  try {
    const { summary }: { summary: string } = await req.json();

    if (!summary || summary.trim().length === 0) {
      return new Response(
        JSON.stringify({
          error: "Invalid input. The summary cannot be empty.",
        }),
        { status: 400 }
      );
    }

    const rewrittenSummary = await rewriteSummary(summary);

    return Response.json(
      { original: summary, rewritten: rewrittenSummary },
      {
        status: 200,
      }
    );
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
    });
  }
}
