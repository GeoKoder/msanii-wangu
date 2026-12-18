import express from "express";
import prisma from "../lib/prisma.js";

const router = express.Router();

// GET /api/business - load the single demo business profile
router.get("/", async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { email: "demo@msaniiwangu.com" },
      include: { business: true },
    });

    if (!user?.business) {
      return res.status(404).json({
        success: false,
        message: "Business profile not found.",
      });
    }

    req.log.info({ businessId: user.business.id }, "business.profile.loaded");

    return res.status(200).json({
      success: true,
      business: user.business,
    });
  } catch (error) {
    req.log.error({ err: error }, "business.profile.load_failed");

    return res.status(500).json({
      success: false,
      message: "Unable to load business profile.",
    });
  }
});

// POST /api/business
router.post("/", async (req, res) => {
  try {
    const {
      name,
      location,
      services,
      audience,
      goals,
      brandVoiceSamples,
      tone,
      description,
      website,
      instagramHandle,
    } = req.body;

    if (!name || !audience) {
      return res.status(400).json({
        success: false,
        message: "Business name and target audience are required.",
      });
    }

    // Temporary user until authentication is implemented
    const user = await prisma.user.upsert({
      where: { email: "demo@msaniiwangu.com" },
      update: {},
      create: {
        email: "demo@msaniiwangu.com",
        passwordHash: "temporary-demo-password",
      },
    });

    const business = await prisma.business.upsert({
      where: { userId: user.id },
      update: {
        name,
        location,
        services: services ?? [],
        audience,
        goals: goals ?? [],
        brandVoiceSamples: brandVoiceSamples ?? [],
        tone,
        description,
        website,
        instagramHandle,
      },
      create: {
        name,
        location,
        services: services ?? [],
        audience,
        goals: goals ?? [],
        brandVoiceSamples: brandVoiceSamples ?? [],
        tone,
        description,
        website,
        instagramHandle,
        userId: user.id,
      },
    });

    req.log.info({ businessId: business.id }, "business.profile.saved");

    return res.status(201).json({
      success: true,
      message: "Business profile saved successfully.",
      business,
    });
  } catch (error) {
    req.log.error({ err: error }, "business.profile.save_failed");

    return res.status(500).json({
      success: false,
      message: "Unable to save business profile.",
    });
  }
});

export default router
