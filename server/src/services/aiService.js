import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { z } from "zod";
import { logger as defaultLogger } from "../lib/logger.js";

const ContentTypeSchema = z.enum([
  "INSTAGRAM_POST",
  "INSTAGRAM_STORY",
  "FACEBOOK_POST",
  "TIKTOK",
  "LINKEDIN_POST",
  "OTHER",
]);

const PostSchema = z.object({
  contentType: ContentTypeSchema,
  caption: z.string().trim().min(1),
  hashtags: z.array(z.string().trim().min(1)).min(1),
  scheduledAt: z.string().datetime({ offset: true }),
  shootSuggestion: z.string().trim().min(1),
});

const GeneratedPostsSchema = z.object({
  posts: z.array(PostSchema).length(30),
});

export class ContentGenerationError extends Error {
  constructor(message, statusCode = 502) {
    super(message);
    this.name = "ContentGenerationError";
    this.statusCode = statusCode;
  }
}

function formatKenyaDate(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return `${values.year}-${values.month}-${values.day}`;
}

function buildPrompt(business, generatedAt) {
  const endDate = new Date(generatedAt.getTime() + 30 * 24 * 60 * 60 * 1000);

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
- Generate exactly 30 posts dated from ${formatKenyaDate(generatedAt)} through ${formatKenyaDate(endDate)}.
- Every contentType must be exactly one of: INSTAGRAM_POST, INSTAGRAM_STORY, FACEBOOK_POST, TIKTOK, LINKEDIN_POST, OTHER.
- Every post must have a non-empty caption, at least one hashtag, a valid ISO 8601 scheduledAt date-time with timezone, and a non-empty shootSuggestion.
- Spread posts across the period. Do not schedule a post in the past.
- Make captions and content ideas distinct. Include transformations, tips, behind the scenes, and offers.
- Return valid JSON only, with no markdown fences or extra text.

Use exactly this JSON shape:
{
  "posts": [
    {
      "contentType": "INSTAGRAM_POST",
      "caption": "Your caption here",
      "hashtags": ["#Kenya", "#Business"],
      "scheduledAt": "2026-12-07T10:00:00+03:00",
      "shootSuggestion": "A photo idea"
    }
  ]
}
  `;
}

function cleanJsonText(responseText) {
  return responseText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

function parseAndValidatePosts(responseText, generatedAt) {
  if (typeof responseText !== "string" || !responseText.trim()) {
    throw new Error("The provider returned an empty response.");
  }

  let parsed;
  try {
    parsed = JSON.parse(cleanJsonText(responseText));
  } catch {
    throw new Error("The provider response was not valid JSON.");
  }

  const result = GeneratedPostsSchema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".") || "posts"}: ${issue.message}`)
      .join("; ");
    throw new Error(`The provider response did not match the post format: ${issues}`);
  }

  const endDate = new Date(generatedAt.getTime() + 30 * 24 * 60 * 60 * 1000);
  const captions = new Set();

  for (const [index, post] of result.data.posts.entries()) {
    const scheduledAt = new Date(post.scheduledAt);
    if (scheduledAt < generatedAt || scheduledAt > endDate) {
      throw new Error(`Post ${index + 1} is outside the next 30-day schedule.`);
    }

    const normalizedCaption = post.caption.toLocaleLowerCase().replace(/\s+/g, " ");
    if (captions.has(normalizedCaption)) {
      throw new Error(`Post ${index + 1} repeats another caption.`);
    }
    captions.add(normalizedCaption);
  }

  return result.data.posts;
}

async function generateWithClaude(prompt) {
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const response = await anthropic.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 12000,
    messages: [{ role: "user", content: prompt }],
  });
  const textBlock = response.content.find((block) => block.type === "text");

  if (!textBlock?.text) {
    throw new Error("Claude returned an empty response.");
  }

  return textBlock.text;
}

async function generateWithOpenAI(prompt) {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: prompt }],
  });
  const content = response.choices[0]?.message?.content;

  if (!content) {
    throw new Error("OpenAI returned an empty response.");
  }

  return content;
}

async function generateValidated(provider, generate, prompt, generatedAt, logger) {
  try {
    const response = await generate(prompt);
    return parseAndValidatePosts(response, generatedAt);
  } catch (firstError) {
    logger.warn(
      { provider, err: firstError },
      "ai.provider.retrying_after_invalid_response",
    );

    const retryPrompt = `${prompt}\n\nYour previous response failed validation: ${firstError.message.slice(0, 500)}. Return a complete corrected JSON response that satisfies every requirement.`;
    const response = await generate(retryPrompt);
    return parseAndValidatePosts(response, generatedAt);
  }
}

export async function generateContent(business, { logger = defaultLogger } = {}) {
  const generatedAt = new Date();
  const prompt = buildPrompt(business, generatedAt);
  const providers = [];

  if (process.env.ANTHROPIC_API_KEY) {
    providers.push(["claude", generateWithClaude]);
  }
  if (process.env.OPENAI_API_KEY) {
    providers.push(["openai", generateWithOpenAI]);
  }

  if (providers.length === 0) {
    throw new ContentGenerationError(
      "AI generation is not configured. Add an Anthropic or OpenAI API key to the server environment.",
      503,
    );
  }

  const failures = [];
  for (const [provider, generate] of providers) {
    try {
      const posts = await generateValidated(provider, generate, prompt, generatedAt, logger);
      return { posts, provider };
    } catch (error) {
      logger.error({ provider, err: error }, "ai.provider.failed");
      failures.push(provider);
    }
  }

  logger.error({ providers: failures }, "ai.providers.exhausted");
  throw new ContentGenerationError(
    "We couldn't generate a valid 30-day content plan. No posts were saved; please try again.",
  );
}
