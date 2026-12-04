import express from "express";
import prisma from "../lib/prisma.js";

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

export default router;
