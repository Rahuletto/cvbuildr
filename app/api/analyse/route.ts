import { ATSResult } from "@/types/Analysis";
import { NextRequest } from "next/server";

interface ResumeForm {
  summary?: string;
  skills: { skills: string[] }[];
  workExperience: { position: string; company: string }[];
  projects: { name: string; description: string }[];
}

const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent";
const GEMINI_API_KEY = process.env.GOOGLE_API_KEY;

// OpenAI-compatible classification via ai.marban.lol (replaces the former
// zero-shot classification calls). The API key is read server-side only,
// inside the helper, from AI_MARBAN_API_KEY.
const AI_MARBAN_BASE_URL = "https://ai.marban.lol/v1";

async function classifyWithChatModel(
  prompt: string,
  labels: string[]
): Promise<{ label: string; confidence: number } | null> {
  const apiKey = process.env.AI_MARBAN_API_KEY;
  if (!apiKey) return null;
  try {
    const response = await fetch(`${AI_MARBAN_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "auto",
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
      }),
    });
    if (!response.ok) {
      console.error(`AI classification failed: ${response.status}`);
      return null;
    }
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data?.choices?.[0]?.message?.content ?? "";
    const match = content.match(/\{[\s\S]*?\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]) as {
      label?: unknown;
      confidence?: unknown;
    };
    if (typeof parsed.label !== "string" || !labels.includes(parsed.label)) {
      return null;
    }
    const confidence = Number(parsed.confidence);
    if (!Number.isFinite(confidence)) return null;
    return {
      label: parsed.label,
      confidence: Math.min(1, Math.max(0, confidence)),
    };
  } catch (error) {
    console.error("AI classification error:", error);
    return null;
  }
}

async function classifySection(
  text: string
): Promise<{ strength: string; confidence: number }> {
  const result = await classifyWithChatModel(
    `Classify the strength of this resume section as strong, moderate, or weak. Reply with ONLY JSON {"label":"strong|moderate|weak","confidence":0.0} where confidence is a number from 0 to 1 for that label. Text: "${text}"`,
    ["strong", "moderate", "weak"]
  );

  if (!result) {
    // Degrade gracefully (was: whole request failed when HF errored).
    return { strength: "moderate", confidence: 50 };
  }

  return {
    strength: result.label,
    confidence: Math.round(result.confidence * 100 * 100) / 100,
  };
}

async function analyzeKeywords(
  resume: string,
  jobDescription: string
): Promise<{ matched: number; total: number }> {
  // Clean and extract keywords (also used as the deterministic fallback
  // when the AI classifier is unavailable).
  const cleanText = (text: string): string => {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  };

  const cleanJobDesc = cleanText(jobDescription);

  const commonWords = new Set([
    "and",
    "the",
    "or",
    "in",
    "at",
    "to",
    "for",
    "with",
    "a",
    "an",
    "of",
    "on",
    "by",
    "is",
    "are",
    "was",
    "were",
    "be",
    "been",
    "this",
    "that",
    "these",
    "those",
    "from",
  ]);
  const extractKeywords = (text: string): string[] => {
    return text
      .split(" ")
      .filter((word) => word.length > 2 && !commonWords.has(word))
      .map((word) => word.replace(/[^a-z]/g, ""))
      .filter((word) => word.length > 2);
  };

  const jobKeywords = Array.from(new Set(extractKeywords(cleanJobDesc)));
  const totalKeywords = jobKeywords.length;

  const classification = await classifyWithChatModel(
    `Classify how well this resume matches this job description as high_match, medium_match, or low_match. Reply with ONLY JSON {"label":"high_match|medium_match|low_match","confidence":0.0} where confidence is a number from 0 to 1 for that label. Resume: "${resume}" Job Description: "${jobDescription}"`,
    ["high_match", "medium_match", "low_match"]
  );

  let matchedKeywords: number;
  if (classification) {
    matchedKeywords = Math.round(totalKeywords * classification.confidence);
  } else {
    const resumeKeywords = new Set(extractKeywords(cleanText(resume)));
    matchedKeywords = jobKeywords.filter((word) =>
      resumeKeywords.has(word)
    ).length;
  }

  return {
    matched: matchedKeywords,
    total: totalKeywords,
  };
}

function evaluateFormatting(resume: string): {
  issues: string[];
  score: number;
} {
  const issues: string[] = [];
  let score = 100;

  if (
    resume.includes("|") ||
    resume.includes("+---") ||
    /[-|=]{3,}/.test(resume)
  ) {
    issues.push(
      "Avoid using ASCII art, tables, or complex formatting in plain text."
    );
    score -= 10;
  }

  if (/[A-Z]{10,}/.test(resume)) {
    issues.push("Avoid using excessive capital letters.");
    score -= 10;
  }

  if (resume.includes("!!!") || resume.includes("???")) {
    issues.push("Remove excessive punctuation marks.");
    score -= 10;
  }

  if (/\s{3,}/.test(resume)) {
    issues.push("Remove excessive spacing between words.");
    score -= 10;
  }

  const requiredSections = ["summary", "skills", "experience", "projects"];
  requiredSections.forEach((section) => {
    if (!resume.toLowerCase().includes(section)) {
      issues.push(
        `Missing '${
          section.charAt(0).toUpperCase() + section.slice(1)
        }' section.`
      );
      score -= 10;
    }
  });

  if (resume.length < 500) {
    issues.push(
      "Resume is too short; include more details about your experience and skills."
    );
    score -= 10;
  } else if (resume.length > 2000) {
    issues.push("Resume is too long; condense your content.");
    score -= 10;
  }

  return { issues, score: Math.max(0, score) };
}

async function semanticAnalysis(
  resume: string,
  jobDescription: string
): Promise<{ semanticScore: number }> {
  const result = await classifyWithChatModel(
    `Classify the semantic match between this resume and this job description as strong, moderate, or weak. Reply with ONLY JSON {"label":"strong|moderate|weak","confidence":0.0} where confidence is a number from 0 to 1 for that label. Resume: "${resume}" Job Description: "${jobDescription}"`,
    ["strong", "moderate", "weak"]
  );

  if (!result) {
    return { semanticScore: 0 };
  }

  return { semanticScore: Math.round(result.confidence * 100) };
}

async function generateSuggestions(
  resume: string,
  jobDescription: string,
  score: number
): Promise<string> {
  const prompt = `
    Analyze the following resume content in comparison to the job description and provide reasons why it got the score. Provide actionable suggestions for improving the resume:
    Resume: "${resume}"
    Job Description: "${jobDescription}"
    Score: "${score}"
    Do not mention my name or do anything, languages will be in skills, ill not give you ceritifications and education so dont include that, no need to be visually appealing. dont talk about that and just do what I asked. Just breakdown of the issues and actionable suggestions, also there are employment dates ok? its that i dont read it from the pdf. also ill be giving summary, work experience and projects separately so dont mind if its missing. just go straight to the content
    Also make sure to provide suggestions for each section of the resume. I would love if you give it as a JSON object with each section as a key and the suggestions as an array of strings. without any kind of markdown, just SIMPLE JSON OK?
    Like {overall: string; summary: string[]; skills: string[]; experience: string[]; projects: string[]; others: string[]} yes array of strings like making them points, without any markdown or anything. Just plain JSON without newlines`;

  const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.8, maxOutputTokens: 1024 },
    }),
  });

  if (!response.ok) {
    console.error(`Error generating suggestions: ${response.statusText}`);
    return "Unable to generate suggestions.";
  }

  const result = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const suggestions =
    result?.candidates?.[0]?.content?.parts?.[0]?.text ||
    "No suggestions available.";

  return suggestions
    .replaceAll("```json", "")
    .replace("```", "")
    .replaceAll("\n", ""); // Assuming $$ delimiter for splitting suggestions
}

// Function to infer job role from resume content
function inferJobRole(resume: ResumeForm): string {
  const content = `${resume.summary || ""} ${resume.skills
    .map((s) => s.skills.join(" "))
    .join(" ")} ${resume.workExperience
    .map((w) => w.position)
    .join(" ")}`.toLowerCase();

  if (
    content.includes("software") ||
    content.includes("developer") ||
    content.includes("programming")
  )
    return "software_developer";
  if (
    content.includes("data") ||
    content.includes("analyst") ||
    content.includes("science")
  )
    return "data_scientist";
  if (
    content.includes("design") ||
    content.includes("ui") ||
    content.includes("ux")
  )
    return "designer";
  return "general";
}

export async function POST(req: NextRequest) {
  try {
    const { summary, skills, workExperience, projects }: ResumeForm =
      await req.json();
    const auth = req.headers.get("Authorization");

    if (auth) {
      const inferredRole = inferJobRole({
        summary,
        skills,
        workExperience,
        projects,
      });
      const jobDescription = getGenericJobDescription(inferredRole);

      const skillsText = skills
        .map((skill) => skill.skills.join(", "))
        .join(" ");
      const workExperienceText = workExperience
        .map((job) => `${job.position} at ${job.company}`)
        .join(" ");
      const projectsText = projects
        .map((project) => `${project.name}: ${project.description}`)
        .join(" ");
      const resumeContent = `${summary ? "summary: " + summary : ""} ${
        skillsText ? "skills: " + skillsText : ""
      } ${workExperienceText ? "experience: " + workExperienceText : ""} ${
        projectsText ? "projects: " + projectsText : ""
      }`;

      const { matched, total } = await analyzeKeywords(
        resumeContent,
        jobDescription
      );
      const keywordScore = total > 0 ? Math.round((matched / total) * 100) : 0;

      const summaryResult = summary
        ? await classifySection(summary)
        : { strength: "weak", confidence: 0 };

      const skillsResult = skillsText
        ? await classifySection(skillsText)
        : { strength: "weak", confidence: 0 };

      const experienceResult = workExperienceText
        ? await classifySection(workExperienceText)
        : { strength: "weak", confidence: 0 };

      const projectsResult = projectsText
        ? await classifySection(projectsText)
        : { strength: "weak", confidence: 0 };

      const confidences = [
        summaryResult.confidence,
        skillsResult.confidence,
        experienceResult.confidence,
        projectsResult.confidence,
      ];
      const overallConfidence =
        Math.round(
          (confidences.reduce((a, b) => a + b, 0) / confidences.length) * 100
        ) / 100;

      const { issues: formattingIssues, score: formattingScore } =
        evaluateFormatting(resumeContent);

      const { semanticScore } = await semanticAnalysis(
        resumeContent,
        jobDescription
      );

      const sectionScore =
        ((+resumeContent.includes("summary") +
          +resumeContent.includes("skills") +
          +resumeContent.includes("experience") +
          +resumeContent.includes("projects")) /
          4) *
        100;

      const overallScore = Math.round(
        keywordScore * 0.4 +
          semanticScore * 0.4 +
          formattingScore * 0.1 +
          sectionScore * 0.1
      );

      const suggestions = await generateSuggestions(
        resumeContent,
        jobDescription,
        overallScore
      );

      let parsedSuggestions;
      try {
        parsedSuggestions = JSON.parse(suggestions);
      } catch {
        parsedSuggestions = suggestions;
      }

      const result: ATSResult = {
        overallScore: {
          score: overallScore,
          confidence: overallConfidence,
        },
        summary: {
          grade: keywordScore > 80 ? "Success" : "Needs Improvement",
          score: Math.min(
            (keywordScore * 2 + summaryResult.confidence) / 2,
            100
          ),
          confidence: summaryResult.confidence,
        },
        skills: {
          score: skillsResult.confidence,
        },
        workExperience: {
          score: semanticScore,
          confidence: experienceResult.confidence,
          completeness: "Complete",
        },
        projects: {
          score: semanticScore,
          confidence: projectsResult.confidence,
        },
        formatting: {
          issues: formattingIssues,
          score: formattingScore,
        },
        keywordMatching: {
          matchScore: keywordScore,
        },
        semanticAnalysis: {
          score: semanticScore,
        },
        sectionCompleteness: {
          completenessScore: sectionScore,
        },
        suggestions: parsedSuggestions,
      };

      return Response.json(result, {
        status: 200,
      });
    } else {
      const inferredRole = inferJobRole({
        summary,
        skills,
        workExperience,
        projects,
      });
      const jobDescription = getGenericJobDescription(inferredRole);

      const skillsText = skills
        .map((skill) => skill.skills.join(", "))
        .join(" ");
      const workExperienceText = workExperience
        .map((job) => `${job.position} at ${job.company}`)
        .join(" ");
      const projectsText = projects
        .map((project) => `${project.name}: ${project.description}`)
        .join(" ");
      const resumeContent = `${summary ? "summary: " + summary : ""} ${
        skillsText ? "skills: " + skillsText : ""
      } ${workExperienceText ? "experience: " + workExperienceText : ""} ${
        projectsText ? "projects: " + projectsText : ""
      }`;

      const { matched, total } = await analyzeKeywords(
        resumeContent,
        jobDescription
      );
      const keywordScore = total > 0 ? Math.round((matched / total) * 100) : 0;

      const summaryResult = summary
        ? await classifySection(summary)
        : { strength: "weak", confidence: 0 };

      const skillsResult = skillsText
        ? await classifySection(skillsText)
        : { strength: "weak", confidence: 0 };

      const experienceResult = workExperienceText
        ? await classifySection(workExperienceText)
        : { strength: "weak", confidence: 0 };

      const projectsResult = projectsText
        ? await classifySection(projectsText)
        : { strength: "weak", confidence: 0 };

      const confidences = [
        summaryResult.confidence,
        skillsResult.confidence,
        experienceResult.confidence,
        projectsResult.confidence,
      ];
      const overallConfidence =
        Math.round(
          (confidences.reduce((a, b) => a + b, 0) / confidences.length) * 100
        ) / 100;

      const { issues: formattingIssues, score: formattingScore } =
        evaluateFormatting(resumeContent);

      const { semanticScore } = await semanticAnalysis(
        resumeContent,
        jobDescription
      );

      const sectionScore =
        ((+resumeContent.includes("summary") +
          +resumeContent.includes("skills") +
          +resumeContent.includes("experience") +
          +resumeContent.includes("projects")) /
          4) *
        100;

      const overallScore = Math.round(
        keywordScore * 0.4 +
          semanticScore * 0.4 +
          formattingScore * 0.1 +
          sectionScore * 0.1
      );

      const suggestions = await generateSuggestions(
        resumeContent,
        jobDescription,
        overallScore
      );

      let parsedSuggestions;
      try {
        parsedSuggestions = JSON.parse(suggestions);
      } catch {
        parsedSuggestions = suggestions;
      }

      const result: ATSResult = {
        overallScore: {
          score: overallScore,
          confidence: overallConfidence,
        },
        summary: {
          grade: keywordScore > 80 ? "Success" : "Needs Improvement",
          score: Math.min(
            (keywordScore * 2 + summaryResult.confidence) / 2,
            100
          ),
          confidence: summaryResult.confidence,
        },
        skills: {
          score: skillsResult.confidence,
        },
        workExperience: {
          score: semanticScore,
          confidence: experienceResult.confidence,
          completeness: "Complete",
        },
        projects: {
          score: semanticScore,
          confidence: projectsResult.confidence,
        },
        formatting: {
          issues: formattingIssues,
          score: formattingScore,
        },
        keywordMatching: {
          matchScore: keywordScore,
        },
        semanticAnalysis: {
          score: semanticScore,
        },
        sectionCompleteness: {
          completenessScore: sectionScore,
        },
        suggestions: parsedSuggestions,
      };

      return Response.json(result, {
        status: 200,
      });
    }
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
    });
  }
}
function getGenericJobDescription(role: string): string {
  const descriptions = {
    software_developer: `We are seeking a skilled Software Developer to join our team. The ideal candidate should have strong programming skills, experience with modern development frameworks, and knowledge of software development best practices. Requirements include: proficiency in multiple programming languages, experience with version control systems, ability to write clean, maintainable code, and strong problem-solving skills.`,

    data_scientist: `Looking for a Data Scientist with strong analytical and programming skills. The ideal candidate should have experience with statistical analysis, machine learning, and data visualization. Requirements include: proficiency in Python/R, experience with ML frameworks, strong mathematics background, and ability to communicate complex findings clearly.`,

    designer: `Seeking a talented UI/UX Designer to create exceptional user experiences. The ideal candidate should have strong design skills and understanding of user-centered design principles. Requirements include: proficiency in design tools, experience with wireframing and prototyping, understanding of accessibility standards, and excellent visual design skills.`,

    general: `Seeking a professional with strong analytical and communication skills. The ideal candidate should have relevant experience in their field, ability to work in a team environment, and excellent problem-solving capabilities. Requirements include: strong organizational skills, attention to detail, and ability to meet deadlines.`,
  };

  return (
    descriptions[role as keyof typeof descriptions] || descriptions.general
  );
}
