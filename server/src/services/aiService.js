import Anthropic from "@anthropic-ai/sdk";
import { raw } from "@prisma/client/runtime/library";
import OpenAI from "openai";
import { z } from "zod";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const PostSchema = z.object({
  contentType: z.enum([
    "INSTAGRAM_POST",
    "INSTAGRAM_STORY",
    "FACEBOOK_POST",
    "TIKTOK",
    "LINKEDIN_POST",
    "OTHER",
  ]),
  caption: z.string().min(1),
  hashtags: z.array(z.string()),
  scheduledAt: z.string(),
  shootSuggestion: z.string().optional(),
});

const GeneratedPostsSchema = z.object({
  posts: z.array(PostSchema).length(30),
});

function buildPrompt(business) {
  return `
    You are a professional Kenyan social media content strategist.

Generate exactly 30 unique social media posts for this business.

BUSINESS DETAILS:
Name: ${business.name}
Location: ${business.location ?? "Kenya"}
Services: ${business.services.join(", ")}
Audience: ${business.audience}
Goals: ${business.goals.join(", ")}
Brand tone: ${business.tone ?? "Friendly and professional"}
Brand voice examples: ${business.brandVoiceSamples.join(" | ")}

KENYAN CONTEXT:
Consider Kenyan payday periods, school seasons, public holidays,
weddings, graduations, weather and local shopping behaviour.
Use natural Kenyan English and occasional Swahili or Sheng where appropriate.

REQUIREMENTS:
- Generate exactly 30 posts.
- Every contentType MUST be exactly one of:
  INSTAGRAM_POST, INSTAGRAM_STORY, FACEBOOK_POST,
  TIKTOK, LINKEDIN_POST, OTHER.
- Do not invent, abbreviate, or change these values.
- Spread posts across the next 30 days.
- Make every caption engaging and original.
- Include relevant hashtags.
- Suggest a photo or visual idea for every post.
- Avoid repeating content ideas.
- Return valid JSON only.
- Do not wrap JSON in markdown code fences.

JSON FORMAT:
{
  "posts": [
    {
      "contentType": "INSTAGRAM_POST",
      "caption": "Your caption here",
      "hashtags": ["#Kenya", "#Business"],
      "scheduledAt": "2026-12-05T10:00:00.000Z",
      "shootSuggestion": "A photo idea"
    }
  ]
}
    `;
}

async function generateWithClaude(prompt) {
  const response = await anthropic.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 12000,
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
  });

  const textBlock = response.content.find((block) => block.type === "text");

  if (!textBlock?.text) {
    throw new Error("Claude returned an empty response.");
  }

  return textBlock.text;
}

async function generateWithOpenAI(prompt) {
  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
  });

  const content = response.choices[0]?.message?.content;

  if (!content) {
    throw new Error("OpenAI returned an empty response.");
  }

  return content;
}

export async function generateContent(business) {
  const prompt = buildPrompt(business);

  let rawResponse;

  try {
    rawResponse = await generateWithClaude(prompt);
  } catch (error) {
    console.error("Claude generation failed:", error.message);

    if (!process.env.OPENAI_API_KEY) {
      throw new Error("Claude failed and OpenAI fallback is not configured.");
    }

    rawResponse = await generateWithOpenAI(prompt);
  }

  if (typeof rawResponse !== "string") {
    throw new Error("AI provider did not return valid text.");
  }

  const cleanedResponse = rawResponse
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  const parsedResponse = JSON.parse(cleanedResponse);

  const allowedTypes = [
    "INSTAGRAM_POST",
    "INSTAGRAM_STORY",
    "FACEBOOK_POST",
    "TIKTOK",
    "LINKEDIN_POST",
    "OTHER",
  ];

  const normalizedPosts = parsedResponse.posts.map((post) => {
    const normalizedType = String(post.contentType)
      .trim()
      .toUpperCase()
      .replaceAll(" ", "_")
      .replaceAll("-", "_");

    return {
      ...post,
      contentType: allowedTypes.includes(normalizedType)
        ? normalizedType
        : "INSTAGRAM_POST",
    };
  });

  return GeneratedPostsSchema.parse({
    posts: normalizedPosts,
  });
}
