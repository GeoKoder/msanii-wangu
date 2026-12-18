import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import prisma from "./lib/prisma.js";
import * as Sentry from "@sentry/node";
import { createHttpLogger } from "./lib/logger.js";
import businessRoutes from "./routes/businessRoutes.js";
import postRoutes from "./routes/postRoutes.js";

dotenv.config();

const app = express();

app.use(createHttpLogger());
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Msanii Wangu API is running!",
  });
});

app.get("/api/db-health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      message: "Database connected successfully!",
    });
  } catch (error) {
    req.log.error({ err: error }, "database.health_check_failed");

    res.status(500).json({
      success: false,
      message: "Database connection failed.",
    });
  }
});

app.use("/api/business", businessRoutes);
app.use("/api/posts", postRoutes);

// Test route to verify Sentry is working (remove in production)
app.get("/api/debug-sentry", function mainHandler() {
  throw new Error('Sentry test error - this is intentional!');
});

Sentry.setupExpressErrorHandler(app);

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  req.log.error({ err, sentryEventId: res.sentry }, "http.unhandled_error");
  res.status(500).json({
    error: "Internal server error",
    // Include error ID for support -- users can share this for debugging
    errorId: res.sentry,
  });
});

export default app;
