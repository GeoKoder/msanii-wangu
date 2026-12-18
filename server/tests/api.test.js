import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  userFindUnique: vi.fn(),
  userUpsert: vi.fn(),
  businessUpsert: vi.fn(),
  postCount: vi.fn(),
  postFindMany: vi.fn(),
  postFindUnique: vi.fn(),
  postUpdate: vi.fn(),
  postCreateMany: vi.fn(),
  generateContent: vi.fn(),
}));

vi.mock("../src/lib/prisma.js", () => ({
  default: {
    $queryRaw: mocks.queryRaw,
    user: {
      findUnique: mocks.userFindUnique,
      upsert: mocks.userUpsert,
    },
    business: {
      upsert: mocks.businessUpsert,
    },
    post: {
      count: mocks.postCount,
      findMany: mocks.postFindMany,
      findUnique: mocks.postFindUnique,
      update: mocks.postUpdate,
      createMany: mocks.postCreateMany,
    },
  },
}));

vi.mock("../src/services/aiService.js", () => ({
  generateContent: mocks.generateContent,
  ContentGenerationError: class ContentGenerationError extends Error {
    constructor(message, statusCode = 502) {
      super(message);
      this.statusCode = statusCode;
    }
  },
}));

import { ContentGenerationError } from "../src/services/aiService.js";
import app from "../src/app.js";

const business = {
  id: "business-1",
  name: "Mtaa Bakery",
  audience: "Local families",
};
const userWithBusiness = { id: "user-1", business };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("health endpoints", () => {
  it("returns a healthy API response", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Msanii Wangu API is running!",
    });
  });

  it("returns success when the database query succeeds", async () => {
    mocks.queryRaw.mockResolvedValueOnce([{ result: 1 }]);

    const response = await request(app).get("/api/db-health");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  it("returns a controlled error when the database query fails", async () => {
    mocks.queryRaw.mockRejectedValueOnce(new Error("Database offline"));

    const response = await request(app).get("/api/db-health");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ success: false, message: "Database connection failed." });
  });
});

describe("business endpoints", () => {
  it("returns the saved business profile", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(userWithBusiness);

    const response = await request(app).get("/api/business");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, business });
    expect(mocks.userFindUnique).toHaveBeenCalledWith({
      where: { email: "demo@msaniiwangu.com" },
      include: { business: true },
    });
  });

  it("returns 404 when there is no business profile", async () => {
    mocks.userFindUnique.mockResolvedValueOnce({ id: "user-1", business: null });

    const response = await request(app).get("/api/business");

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Business profile not found.");
  });

  it("returns 500 when loading a business fails", async () => {
    mocks.userFindUnique.mockRejectedValueOnce(new Error("Database offline"));

    const response = await request(app).get("/api/business");

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("Unable to load business profile.");
  });

  it("requires both a business name and target audience", async () => {
    const response = await request(app).post("/api/business").send({ name: "Mtaa Bakery" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Business name and target audience are required.");
    expect(mocks.userUpsert).not.toHaveBeenCalled();
  });

  it("saves a profile and defaults omitted list fields to empty arrays", async () => {
    mocks.userUpsert.mockResolvedValueOnce({ id: "user-1" });
    mocks.businessUpsert.mockResolvedValueOnce(business);

    const response = await request(app)
      .post("/api/business")
      .send({ name: "Mtaa Bakery", audience: "Local families" });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      success: true,
      message: "Business profile saved successfully.",
      business,
    });
    expect(mocks.businessUpsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: "user-1" },
      create: expect.objectContaining({
        name: "Mtaa Bakery",
        audience: "Local families",
        services: [],
        goals: [],
        brandVoiceSamples: [],
      }),
    }));
  });

  it("returns 500 when saving a business fails", async () => {
    mocks.userUpsert.mockRejectedValueOnce(new Error("Database offline"));

    const response = await request(app)
      .post("/api/business")
      .send({ name: "Mtaa Bakery", audience: "Local families" });

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("Unable to save business profile.");
  });
});

describe("post endpoints", () => {
  it("returns posts ordered by scheduled date for the demo business", async () => {
    const posts = [{ id: "post-1", caption: "Fresh bread" }];
    mocks.userFindUnique.mockResolvedValueOnce(userWithBusiness);
    mocks.postFindMany.mockResolvedValueOnce(posts);

    const response = await request(app).get("/api/posts");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, count: 1, posts });
    expect(mocks.postFindMany).toHaveBeenCalledWith({
      where: { businessId: "business-1" },
      orderBy: { scheduledAt: "asc" },
    });
  });

  it("returns 404 when posts are requested without a business", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(null);

    const response = await request(app).get("/api/posts");

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Business profile not found.");
  });

  it("returns 500 when posts cannot be loaded", async () => {
    mocks.userFindUnique.mockRejectedValueOnce(new Error("Database offline"));

    const response = await request(app).get("/api/posts");

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("Unable to retrieve posts.");
  });

  it("rejects an empty post update", async () => {
    const response = await request(app).patch("/api/posts/post-1").send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid post data.");
    expect(mocks.postFindUnique).not.toHaveBeenCalled();
  });

  it("returns 404 when updating a post that does not exist", async () => {
    mocks.postFindUnique.mockResolvedValueOnce(null);

    const response = await request(app)
      .patch("/api/posts/post-missing")
      .send({ caption: "New caption" });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Post not found.");
  });

  it("validates update fields and converts scheduledAt into a Date", async () => {
    const scheduledAt = "2027-01-01T12:30:00.000Z";
    const updatedPost = { id: "post-1", caption: "Updated", scheduledAt: new Date(scheduledAt) };
    mocks.postFindUnique.mockResolvedValueOnce({ id: "post-1" });
    mocks.postUpdate.mockResolvedValueOnce(updatedPost);

    const response = await request(app)
      .patch("/api/posts/post-1")
      .send({ caption: "Updated", scheduledAt });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "Post updated successfully.",
      post: { ...updatedPost, scheduledAt },
    });
    expect(mocks.postUpdate).toHaveBeenCalledWith({
      where: { id: "post-1" },
      data: { caption: "Updated", scheduledAt: new Date(scheduledAt) },
    });
  });

  it("returns 500 when updating a post fails", async () => {
    mocks.postFindUnique.mockResolvedValueOnce({ id: "post-1" });
    mocks.postUpdate.mockRejectedValueOnce(new Error("Database offline"));

    const response = await request(app)
      .patch("/api/posts/post-1")
      .send({ caption: "Updated" });

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("Unable to update post.");
  });

  it("returns 404 when generation is requested without a business", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(null);

    const response = await request(app).post("/api/posts/generate");

    expect(response.status).toBe(404);
    expect(mocks.generateContent).not.toHaveBeenCalled();
  });

  it("prevents generating a second plan while posts are already scheduled", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(userWithBusiness);
    mocks.postCount.mockResolvedValueOnce(1);

    const response = await request(app).post("/api/posts/generate");

    expect(response.status).toBe(409);
    expect(response.body.message).toContain("already have 1 post");
    expect(mocks.generateContent).not.toHaveBeenCalled();
  });

  it("generates and saves posts as drafts when no upcoming plan exists", async () => {
    const posts = [{
      contentType: "INSTAGRAM_POST",
      caption: "Fresh bread every morning",
      hashtags: ["#Kenya"],
      scheduledAt: "2027-01-01T08:00:00.000Z",
      shootSuggestion: "Show bread from the oven",
    }];
    mocks.userFindUnique.mockResolvedValueOnce(userWithBusiness);
    mocks.postCount.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
    mocks.generateContent.mockResolvedValueOnce({ posts, provider: "claude" });
    mocks.postCreateMany.mockResolvedValueOnce({ count: 1 });

    const response = await request(app).post("/api/posts/generate");

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      success: true,
      message: "1 content posts generated successfully.",
      count: 1,
      provider: "claude",
    });
    expect(mocks.postCreateMany).toHaveBeenCalledWith({
      data: [{
        ...posts[0],
        scheduledAt: new Date(posts[0].scheduledAt),
        provider: "claude",
        businessId: "business-1",
        status: "DRAFT",
      }],
    });
  });

  it("does not save generated posts if another request creates a plan in parallel", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(userWithBusiness);
    mocks.postCount.mockResolvedValueOnce(0).mockResolvedValueOnce(1);
    mocks.generateContent.mockResolvedValueOnce({ posts: [], provider: "claude" });

    const response = await request(app).post("/api/posts/generate");

    expect(response.status).toBe(409);
    expect(response.body.message).toContain("No duplicate posts were saved");
    expect(mocks.postCreateMany).not.toHaveBeenCalled();
  });

  it("passes generation service errors through with their HTTP status", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(userWithBusiness);
    mocks.postCount.mockResolvedValueOnce(0);
    mocks.generateContent.mockRejectedValueOnce(new ContentGenerationError("AI not configured", 503));

    const response = await request(app).post("/api/posts/generate");

    expect(response.status).toBe(503);
    expect(response.body.message).toBe("AI not configured");
  });

  it("returns a controlled error for unexpected generation or persistence failures", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(userWithBusiness);
    mocks.postCount.mockResolvedValueOnce(0);
    mocks.generateContent.mockRejectedValueOnce(new Error("Unexpected failure"));

    const response = await request(app).post("/api/posts/generate");

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("We couldn't save the generated content. Please try again.");
  });
});
