import express from "express";
import prisma from "../lib/prisma.js";
import { generateContent } from "../services/aiService.js";

const router = express.Router();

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

    return res.status(200).json({
      success: true,
      count: posts.length,
      posts,
    });
  } catch (error) {
    console.error("Fetch posts error:", error);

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

    // Generate content using AI
    const result = await generateContent(user.business);

    // Save generated posts in PostgreSQL
    const posts = await prisma.post.createMany({
      data: result.posts.map((post) => ({
        ...post,
        scheduledAt: new Date(post.scheduledAt),
        businessId: user.business.id,
        status: "DRAFT",
      })),
    });

    return res.status(201).json({
      success: true,
      message: "30 content posts generated successfully.",
      count: posts.count,
    });
  } catch (error) {
    console.error("Content generation error:", error);

    return res.status(500).json({
      success: false,
      message: "Content generation faield.",
      error: error.message,
    });
  }
});

export default router;
