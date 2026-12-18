import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContentGenerationError, generateContent } from "../src/services/aiService.js";

const { anthropicCreate, openaiCreate } = vi.hoisted(() => ({
  anthropicCreate: vi.fn(),
  openaiCreate: vi.fn(),
}));

vi.mock("@anthropic-ai/sdk", () => ({
  default: class Anthropic {
    messages = { create: anthropicCreate };
  },
}));

vi.mock("openai", () => ({
  default: class OpenAI {
    chat = { completions: { create: openaiCreate } };
  },
}));

const makeGeneratedPosts = () => ({
  posts: Array.from({ length: 30 }, (_, index) => ({
    contentType: "INSTAGRAM_POST",
    caption: `Useful post number ${index + 1}`,
    hashtags: ["#Kenya"],
    scheduledAt: new Date(Date.now() + (index + 1) * 60 * 60 * 1000).toISOString(),
    shootSuggestion: `Show idea ${index + 1}`,
  })),
});

const anthropicResponse = (value) => ({
  content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }],
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-18T00:00:00.000Z"));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("OPENAI_API_KEY", "");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("generateContent", () => {
  it("reports missing provider configuration with a service-unavailable status", async () => {
    await expect(generateContent({
      name: "Sample business",
      services: [],
      audience: "Local customers",
      goals: [],
      brandVoiceSamples: [],
    })).rejects.toMatchObject({
      name: "ContentGenerationError",
      statusCode: 503,
    });
    expect(anthropicCreate).not.toHaveBeenCalled();
    expect(openaiCreate).not.toHaveBeenCalled();
  });

  it("returns exactly 30 validated posts from Claude and includes business context", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-anthropic-key");
    const generated = makeGeneratedPosts();
    anthropicCreate.mockResolvedValueOnce(anthropicResponse(generated));

    const result = await generateContent({
      name: "Mtaa Bakery",
      location: "Nairobi",
      services: ["Bread", "Cakes"],
      audience: "Local families",
      goals: ["More store visits"],
      brandVoiceSamples: ["Fresh from our oven"],
      tone: "Warm",
    });

    expect(result).toEqual({ ...generated, provider: "claude" });
    expect(result.posts).toHaveLength(30);
    const prompt = anthropicCreate.mock.calls[0][0].messages[0].content;
    expect(prompt).toContain("Mtaa Bakery");
    expect(prompt).toContain("Bread, Cakes");
    expect(prompt).toContain("Local families");
  });

  it("retries a provider once when its response is invalid, then accepts valid posts", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-anthropic-key");
    anthropicCreate
      .mockResolvedValueOnce(anthropicResponse("not JSON"))
      .mockResolvedValueOnce(anthropicResponse(makeGeneratedPosts()));
    const requestLogger = { warn: vi.fn(), error: vi.fn() };

    const result = await generateContent({
      name: "Mtaa Bakery",
      services: [],
      audience: "Local families",
      goals: [],
      brandVoiceSamples: [],
    }, { logger: requestLogger });

    expect(result.posts).toHaveLength(30);
    expect(anthropicCreate).toHaveBeenCalledTimes(2);
    expect(anthropicCreate.mock.calls[1][0].messages[0].content).toContain("previous response failed validation");
    expect(requestLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "claude", err: expect.any(Error) }),
      "ai.provider.retrying_after_invalid_response",
    );
  });

  it("falls back to OpenAI when Claude fails validation after its retry", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-anthropic-key");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    const generated = makeGeneratedPosts();
    anthropicCreate.mockResolvedValue(anthropicResponse("not JSON"));
    openaiCreate.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify(generated) } }],
    });

    const result = await generateContent({
      name: "Mtaa Bakery",
      services: [],
      audience: "Local families",
      goals: [],
      brandVoiceSamples: [],
    });

    expect(result).toEqual({ ...generated, provider: "openai" });
    expect(anthropicCreate).toHaveBeenCalledTimes(2);
    expect(openaiCreate).toHaveBeenCalledTimes(1);
  });

  it("converts failures from every configured provider into a generation error", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-anthropic-key");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
    anthropicCreate.mockRejectedValue(new Error("Claude unavailable"));
    openaiCreate.mockRejectedValue(new Error("OpenAI unavailable"));
    const requestLogger = { warn: vi.fn(), error: vi.fn() };

    await expect(generateContent({
      name: "Mtaa Bakery",
      services: [],
      audience: "Local families",
      goals: [],
      brandVoiceSamples: [],
    }, { logger: requestLogger })).rejects.toBeInstanceOf(ContentGenerationError);
    expect(anthropicCreate).toHaveBeenCalledTimes(2);
    expect(openaiCreate).toHaveBeenCalledTimes(2);
    expect(requestLogger.error).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "claude", err: expect.any(Error) }),
      "ai.provider.failed",
    );
    expect(requestLogger.error).toHaveBeenCalledWith(
      { providers: ["claude", "openai"] },
      "ai.providers.exhausted",
    );
  });
});
