import { describe, expect, it } from "vitest";
import { ContentGenerationError } from "../src/services/aiService.js";

describe("ContentGenerationError", () => {
  it("defaults to a bad-gateway status for provider failures", () => {
    const error = new ContentGenerationError("Provider failed");

    expect(error).toMatchObject({
      name: "ContentGenerationError",
      message: "Provider failed",
      statusCode: 502,
    });
  });

  it("preserves an explicit HTTP status code", () => {
    const error = new ContentGenerationError("Provider not configured", 503);

    expect(error.statusCode).toBe(503);
  });
});