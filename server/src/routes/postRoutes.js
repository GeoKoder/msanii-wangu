import express from "express";
import prisma from "../lib/prisma.js";
import {
  ContentGenerationError,
  generateContent,
} from "../services/aiService.js";
import { z } from "zod";

const router = express.Router();

const getUpcomingPlanCount = (businessId) => {
  const now = new Date();
  const end = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  return prisma.post.count({
    where: {
      businessId,
      scheduledAt: { gte: now, lt: end },
    },
  });
};

// GET /api/posts
router.get("/", async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: {
        email: "demo@msaniiwangu.com",
      },
      include: {
        business: true,
      },
    });

    if (!user || !user.business) {
      return res.status(404).json({
        success: false,
        message: "Business profile not found.",
      });
    }

    const posts = await prisma.post.findMany({
      where: {
        businessId: user.business.id,
      },
      orderBy: {
        scheduledAt: "asc",
      },
    });

    req.log.info({ businessId: user.business.id, count: posts.length }, "posts.listed");

    return res.status(200).json({
      success: true,
      count: posts.length,
      posts,
    });
  } catch (error) {
    req.log.error({ err: error }, "posts.list_failed");

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve posts.",
    });
  }
});

// POST /api/posts/generate
router.post("/generate", async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: {
        email: "demo@msaniiwangu.com",
      },
      include: {
        business: true,
      },
    });

    if (!user || !user.business) {
      return res.status(404).json({
        success: false,
        message: "Business profile not found.",
      });
    }

    const existingPlanCount = await getUpcomingPlanCount(user.business.id);
    if (existingPlanCount > 0) {
      req.log.warn(
        { businessId: user.business.id, upcomingPostCount: existingPlanCount },
        "posts.generation_conflict",
      );

      return res.status(409).json({
        success: false,
        message: `You already have ${existingPlanCount} post${existingPlanCount === 1 ? "" : "s"} in the next 30 days. Review your current plan in the calendar before generating another batch.`,
      });
    }

    // Generate content using AI
    const result = await generateContent(user.business, { logger: req.log });

    // Check again before saving in case another request created a plan while AI was generating.
    const planCreatedDuringGeneration = await getUpcomingPlanCount(user.business.id);
    if (planCreatedDuringGeneration > 0) {
      req.log.warn(
        { businessId: user.business.id, upcomingPostCount: planCreatedDuringGeneration },
        "posts.generation_race_conflict",
      );

      return res.status(409).json({
        success: false,
        message: "A content plan was created while this batch was generating. No duplicate posts were saved.",
      });
    }

    // Save generated posts in PostgreSQL
    const posts = await prisma.post.createMany({
      data: result.posts.map((post) => ({
        ...post,
        scheduledAt: new Date(post.scheduledAt),
        provider: result.provider,
        businessId: user.business.id,
        status: "DRAFT",
      })),
    });

    req.log.info(
      { businessId: user.business.id, count: posts.count, provider: result.provider },
      "posts.generated",
    );

    return res.status(201).json({
      success: true,
      message: `${posts.count} content posts generated successfully.`,
      count: posts.count,
      provider: result.provider,
    });
  } catch (error) {
    req.log.error({ err: error }, "posts.generation_failed");

    if (error instanceof ContentGenerationError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "We couldn't save the generated content. Please try again.",
    });
  }
});

const updatePostSchema = z.object({
  caption: z.string().min(1).optional(),
  hashtags: z.array(z.string()).optional(),
  scheduledAt: z.string().datetime().optional(),
  status: z.enum(["DRAFT", "APPROVED", "SCHEDULED", "PUBLISHED"]).optional(),
  photoUrl: z.string().url().nullable().optional(),
  shootSuggestion: z.string().nullable().optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field must be provided" }
);

router.patch("/:id", async (req, res) => {
  try {
    const validation = updatePostSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid post data.",
        errors: validation.error.issues,
      })
    }

    const post = await prisma.post.findUnique({
      where: { id: req.params.id },
    })

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found.",
      })
    }

    const updatedPost = await prisma.post.update({
      where: { id: req.params.id },
      data: {
        ...validation.data,
        ...(validation.data.scheduledAt && {
          scheduledAt: new Date(validation.data.scheduledAt),
        }),
      }
    })

    req.log.info(
      { postId: req.params.id, updatedFields: Object.keys(validation.data) },
      "post.updated",
    );

    return res.status(200).json({
      success: true,
      message: "Post updated successfully.",
      post: updatedPost,
    })
  } catch (error) {
    req.log.error({ err: error, postId: req.params.id }, "post.update_failed")

    return res.status(500).json({
      success: false,
      message: "Unable to update post.",
    })
  }
})

export default router;
